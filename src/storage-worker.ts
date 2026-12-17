import { DatabaseSync } from "node:sqlite";
import { parentPort, workerData } from "node:worker_threads";
import { isRecord, type Knowledge, type Request } from "./records";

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
    "SELECT data FROM records WHERE kind=? AND lookup=? ORDER BY (data->>'at') DESC",
  );
  return (request: Request): Knowledge[] => {
    switch (request.op) {
      case "ready":
        return [];
      case "get":
        return read.all(request.kind, request.key).map(decode);
      case "find":
        return find.all(request.kind, request.key).map(decode);
      case "close":
        db.close();
        return [];
      case "save":
        db.exec("BEGIN");
        try {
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
