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
  if (version === 1 && applicationId === 0x53564e54) return;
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
  initialise(db);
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
  const recordOnce = db.prepare(
    "INSERT INTO records(kind,id,data) VALUES('observation',?,?) ON CONFLICT(kind,id) DO NOTHING",
  );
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
    if (recordOnce.run(row.id, JSON.stringify(row)).changes === 1)
      return { row, added: true };
    const existing = decode(read.get("observation", row.id)!);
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
    if (before !== JSON.stringify(context))
      insert.run("observation", row.id, JSON.stringify(existing));
    return { row: existing, added: false };
  }
  const canonical = (entry: Observation) =>
    entry.source === "player-confirmed"
      ? entry.id.slice(0, entry.id.lastIndexOf(":"))
      : entry.id;
  function statsFor(row: Observation, added: boolean): Stat {
    const ranges: [number, number][] = row.values.map((n) => [n, n]);
    const identities = new Set<string>();
    for (const entry of find.iterate("observation", row.item)) {
      const sample = decode(entry);
      if (
        sample.kind !== "observation" ||
        sample.values.length !== ranges.length
      )
        throw new Error("Inconsistent observation");
      // A confirmed identical copy stays counted if a later scan resolves its affix.
      if (
        sample.context?.affix !== row.context?.affix &&
        canonical(sample) !== canonical(row)
      )
        continue;
      identities.add(sample.identity ?? sample.id);
      sample.values.forEach((value, i) => {
        const pair = ranges[i]!;
        pair[0] = Math.min(pair[0], value);
        pair[1] = Math.max(pair[1], value);
      });
    }
    return { added, count: identities.size, ranges };
  }
  return (request: Request): Knowledge[] | { stats: Stat[] } => {
    switch (request.op) {
      case "ready":
        return [];
      case "rates":
        return rates.all(request.league, request.patch).map(decode);
      case "get":
        return read.all(request.kind, request.key).map(decode);
      case "find":
        return find.all(request.kind, request.key).map(decode);
      case "close":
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
