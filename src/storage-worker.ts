import { normalizeDatabase, normalized } from "./normalized";
import { DatabaseSync } from "node:sqlite";
import { parentPort, workerData } from "node:worker_threads";
import {
  isRecord,
  type Knowledge,
  type Request,
  type Stat,
  type Observation,
} from "./records";

function initialise(db: DatabaseSync) {
  const version = db.prepare("PRAGMA user_version").get()?.user_version;
  const applicationId = db
    .prepare("PRAGMA application_id")
    .get()?.application_id;
  if ((version === 1 || version === 2) && applicationId === 0x53564e54) return;
  if (
    applicationId !== 0 ||
    version !== 0 ||
    db.prepare("SELECT 1 FROM sqlite_schema LIMIT 1").get()
  )
    throw new Error("Unsupported knowledge schema");
  db.exec(`BEGIN;
CREATE TABLE records(
kind TEXT NOT NULL,
id TEXT NOT NULL,
data TEXT NOT NULL CHECK(json_valid(data)),
lookup TEXT GENERATED ALWAYS AS (CASE kind
 WHEN 'base' THEN data->>'name'
 WHEN 'modifier' THEN data->>'classification'
 WHEN 'observation' THEN data->>'item'
 WHEN 'market' THEN data->>'equipment'
 WHEN 'currency' THEN data->>'pair'
 WHEN 'history' THEN data->>'session'
 END),
parent TEXT GENERATED ALWAYS AS (CASE WHEN kind='history' THEN 'session' END),
PRIMARY KEY(kind,id),
FOREIGN KEY(parent,lookup) REFERENCES records(kind,id) DEFERRABLE INITIALLY DEFERRED
) STRICT;
CREATE INDEX by_lookup ON records(kind,lookup,(data->>'at') DESC);
PRAGMA application_id=0x53564e54;
PRAGMA user_version=1;
COMMIT`);
}
function decode(row: { [key: string]: unknown }) {
  if (typeof row.data !== "string") throw new Error("Invalid data");
  const record: unknown = JSON.parse(row.data);
  if (!isRecord(record)) throw new Error("Invalid knowledge");
  return record;
}
function storage(path: string) {
  const db = new DatabaseSync(path, { enableForeignKeyConstraints: true });
  const fresh = db.prepare("PRAGMA user_version").get()?.user_version === 0;
  try {
    initialise(db);
    if (db.prepare("PRAGMA user_version").get()?.user_version === 1) {
      if (fresh) {
        normalizeDatabase(db, path, true);
      } else {
        normalizeDatabase(db, path);
        db.exec("VACUUM");
      }
    }
  } catch (error) {
    db.close();
    throw error;
  }
  const tables = normalized(db);
  const insert = db.prepare(
    "INSERT INTO records(kind,id,data) VALUES(?,?,?) ON CONFLICT(kind,id) DO UPDATE SET data=excluded.data",
  );
  const read = db.prepare("SELECT data FROM records WHERE kind=? AND id=?");
  const find = db.prepare(
    "SELECT data FROM records WHERE kind=? AND lookup=? ORDER BY (data->>'at') DESC, rowid DESC",
  );
  // A later insert wins even for same-millisecond corrections in different units.
  const rates = db.prepare(`SELECT data FROM records WHERE kind='currency'
 AND COALESCE(data->>'league','')=? AND COALESCE(data->>'patch','')=?
 ORDER BY (data->>'at') DESC, rowid DESC`);
  function insertObservation(row: Observation) {
    if (
      !isRecord(row) ||
      row.kind !== "observation" ||
      !row.context ||
      !row.identity ||
      !row.item.startsWith("observed:1:") ||
      !row.id.startsWith(row.item + ":")
    )
      throw new Error("Invalid observation");
    const existing = tables.observed(row.id);
    if (!existing) {
      tables.saveObservation(row);
      return { row, added: true };
    }
    if (
      existing.kind !== "observation" ||
      !existing.context ||
      existing.identity !== row.identity ||
      existing.item !== row.item
    )
      throw new Error("Observation identity mismatch");
    // More detailed copies fill gaps without changing the first sighting or creating another item.
    const context = existing.context;
    const before = JSON.stringify(context);
    context.base ??= row.context.base;
    context.affix ??= row.context.affix;
    context.tier ??= row.context.tier;
    context.evidence ??= row.context.evidence;
    if (before !== JSON.stringify(context)) tables.saveObservation(existing);
    return { row: existing, added: false };
  }
  // Aggregate in SQLite. An explicitly confirmed second copy keeps the
  // same canonical key when richer evidence fills in the original side.
  const rangesFor = db.prepare(`WITH matches AS (
 SELECT id,coalesce(identity,key) AS sample FROM observations
 WHERE family=(SELECT id FROM terms WHERE value=?) AND
 (side IS (SELECT id FROM terms WHERE value=?) OR key=? OR
 (source=(SELECT id FROM terms WHERE value='player-confirmed') AND key GLOB ?))
 )
 SELECT v.position,min(v.value) lo,max(v.value) hi,count(distinct m.sample) samples,
 count(*) entries FROM matches m LEFT JOIN observation_values v ON v.observation=m.id
 GROUP BY v.position ORDER BY v.position`);
  function statsFor(row: Observation, added: boolean): Stat {
    const key =
      row.source === "player-confirmed"
        ? row.id.slice(0, row.id.lastIndexOf(":"))
        : row.id;
    const results = rangesFor.all(
      row.item,
      row.context?.affix ?? null,
      key,
      key + ":*",
    );
    const count = Number(results[0]?.samples ?? 0);
    const ranges: [number, number][] = [];
    for (const result of results) {
      if (result.entries !== results[0]?.entries || result.samples !== count)
        throw Error("Inconsistent observation");
      if (result.position !== null)
        ranges.push([Number(result.lo), Number(result.hi)]);
    }
    if (ranges.length !== row.values.length)
      throw Error("Inconsistent observation");
    return { count, added, ranges };
  }
  return (
    request: Request,
  ): Knowledge[] | import("./records").EvidencePage | { stats: Stat[] } => {
    switch (request.op) {
      case "completed":
        return db
          .prepare(
            "SELECT data FROM records WHERE kind='craft' AND id != 'workbench:1' AND json_extract(data,'$.state.closed') IS NOT NULL ORDER BY rowid DESC LIMIT 25 OFFSET ?",
          )
          .all(request.offset)
          .map(decode);
      case "ready":
        return [];
      case "sales":
        return db
          .prepare(
            "SELECT data FROM records WHERE kind='market' AND data->>'purpose'='Sale' AND id NOT IN (SELECT data->>'corrects' FROM records WHERE kind='market' AND data->>'corrects' IS NOT NULL) AND data->>'stateKey' IN (SELECT value FROM json_each(?)) ORDER BY data->>'at' DESC",
          )
          .all(JSON.stringify(request.keys))
          .map(decode);
      case "rates":
        return rates.all(request.league, request.patch).map(decode);
      case "gameScans":
        return tables.gameScans(request.league, request.patch, request.variant);
      case "recheck":
        return tables.recheck(request.patch, request.revision);
      case "page":
        return tables.page(request.mode, request.offset);
      case "get": {
        const row = tables.get(request.kind, request.key);
        return row ? [row] : read.all(request.kind, request.key).map(decode);
      }
      case "find":
        return (
          tables.find(request.kind, request.key) ??
          find.all(request.kind, request.key).map(decode)
        );
      case "close":
        db.exec("PRAGMA optimize");
        db.close();
        return [];
      case "observe":
      case "save":
        db.exec("BEGIN");
        try {
          if (request.op === "observe") {
            const saved = request.rows.map(insertObservation);
            const stats = saved.map(({ row, added }) => statsFor(row, added));
            db.exec("COMMIT");
            return { stats };
          }
          for (const record of request.rows) {
            if (!isRecord(record)) throw new Error("Invalid record");
            if (!tables.save(record))
              insert.run(record.kind, record.id, JSON.stringify(record));
          }
          db.exec("COMMIT");
        } catch (error) {
          if (db.isTransaction) db.exec("ROLLBACK");
          throw error;
        }
        return [];
    }
  };
}
if (typeof workerData !== "string" || !parentPort)
  throw new Error("Missing storage configuration");
const execute = storage(workerData);
const port = parentPort;
port.on("message", ({ id, request }: { id: number; request: Request }) => {
  try {
    port.postMessage({ id, rows: execute(request) });
  } catch {
    port.postMessage({ id });
  }
  if (request.op === "close") port.close();
});
