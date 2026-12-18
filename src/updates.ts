import { DatabaseSync } from "node:sqlite";
import { createHash, randomUUID } from "node:crypto";
import type { Pool } from "./pools";
export const origin =
  "https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/";
export const permission = "Private local reference · redistribution unverified";
function atomic<T>(db: DatabaseSync, work: () => T) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}
export function upgrade(
  db: DatabaseSync,
  path: string,
  version: number,
  sql: string | (() => void),
) {
  const prior = db.prepare("PRAGMA user_version").get()?.user_version;
  if (prior === version) return;
  if (typeof prior !== "number" || prior + 1 !== version)
    throw Error("Unsupported schema");
  if (prior) {
    const backup = path + "." + randomUUID() + ".bak";
    db.prepare("VACUUM INTO ?").run(backup);
    const copy = new DatabaseSync(backup, { readOnly: true });
    try {
      if (
        copy.prepare("PRAGMA integrity_check").get()?.integrity_check !==
          "ok" ||
        copy.prepare("PRAGMA user_version").get()?.user_version !== prior
      )
        throw Error("Invalid backup");
    } finally {
      copy.close();
    }
  }
  atomic(db, () => {
    if (typeof sql === "string") db.exec(sql);
    else sql();
    db.exec("PRAGMA user_version=" + version);
  });
}
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
export function openUpdates(db: DatabaseSync, path = ":memory:") {
  upgrade(
    db,
    path,
    1,
    `
 CREATE TABLE facts(hash TEXT PRIMARY KEY, body TEXT NOT NULL);
 CREATE TABLE revisions(id TEXT PRIMARY KEY,patch TEXT NOT NULL,manifest TEXT NOT NULL,checksum TEXT NOT NULL);
 CREATE TABLE activations(n INTEGER PRIMARY KEY,patch TEXT NOT NULL,revision TEXT NOT NULL,previous TEXT,undone INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE history(n INTEGER PRIMARY KEY,at INTEGER NOT NULL,message TEXT NOT NULL);
 CREATE TABLE state(id TEXT PRIMARY KEY,value TEXT NOT NULL);`,
  );
  const log = (message: string) => {
    db.prepare("INSERT INTO history(at,message) VALUES(?,?)").run(
      Date.now(),
      message,
    );
    return message;
  };
  const head = (patch: string) =>
    db
      .prepare(
        "SELECT revision FROM activations WHERE patch=? AND undone=0 ORDER BY n DESC LIMIT 1",
      )
      .get(patch)?.revision;
  const get = (id: string) =>
    String(
      db.prepare("SELECT value FROM state WHERE id=?").get(id)?.value ?? "",
    );
  const set = (id: string, value: string) =>
    db.prepare("INSERT OR REPLACE INTO state VALUES(?,?)").run(id, value);
  function read(id: string) {
    const row = db.prepare("SELECT * FROM revisions WHERE id=?").get(id);
    if (
      !row ||
      typeof row.manifest !== "string" ||
      digest(row.manifest) !== row.checksum
    )
      throw Error("Invalid manifest");
    const manifest = JSON.parse(row.manifest) as {
      meta: Omit<Pool, "bases" | "mods">;
      bases: string[];
      mods: string[];
    };
    const fetch = db.prepare("SELECT body FROM facts WHERE hash=?");
    function decode<T>(key: string): T {
      const body = fetch.get(key)?.body;
      if (typeof body !== "string" || digest(body) !== key)
        throw Error("Invalid record");
      return JSON.parse(body) as T;
    }
    return {
      ...manifest.meta,
      bases: manifest.bases.map((k) => decode<Pool["bases"][number]>(k)),
      mods: manifest.mods.map((k) => decode<Pool["mods"][number]>(k)),
    };
  }
  function active() {
    return db
      .prepare("SELECT DISTINCT patch FROM activations WHERE undone=0")
      .all()
      .map((row) => read(String(head(String(row.patch)))));
  }
  function install(pool: Pool, baseline?: Pool) {
    const { bases, mods, ...meta } = pool;
    const { patch, revision } = meta;
    const quarantine = (why: string) =>
      atomic(db, () => {
        const payload = JSON.stringify({ why, pool });
        set("quarantine:" + digest(payload), payload);
        return log("Quarantined · " + revision.slice(0, 10) + " · " + why);
      });
    if (
      !/^[a-f0-9]{40}$/.test(revision) ||
      meta.source !== origin + revision + "/src/Data" ||
      meta.reuse !== permission ||
      meta.league !== null ||
      !/^\d+\.\d+(?:\.\d+)?$/.test(patch) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(meta.checked)
    )
      return quarantine("Unsupported source, scope or permissions");
    if (
      !bases.length ||
      !mods.length ||
      new Set(mods.map((m) => m.id)).size !== mods.length ||
      bases.some((b) => !b.name || !b.category || !b.tags.length) ||
      mods.some(
        (m) =>
          !m.id ||
          !m.name ||
          !m.group ||
          !m.rules.length ||
          !m.lines.length ||
          !Number.isSafeInteger(m.level) ||
          m.level < 1 ||
          m.weight.kind !== "unknown",
      )
    )
      return quarantine("Incomplete or conflicting definitions");
    const prior = db
      .prepare("SELECT id FROM revisions WHERE id=?")
      .get(revision);
    if (prior) {
      const old = read(revision);
      if (
        old.patch !== patch ||
        JSON.stringify(old.bases) !== JSON.stringify(bases) ||
        JSON.stringify(old.mods) !== JSON.stringify(mods)
      )
        return quarantine("Revision reused with different content");
      return "Unchanged · " + patch;
    }
    const previous = head(patch);
    const current = previous ? read(String(previous)) : baseline;
    if (current) {
      const incoming = new Map(mods.map((m) => [m.id, JSON.stringify(m)]));
      const identity = (b: Pool["bases"][number]) =>
        JSON.stringify([b.name, b.category]);
      const known = new Set(current.bases.map(identity));
      const oldBases = new Set(current.bases.map((b) => JSON.stringify(b)));
      const baseSet = new Set(bases.map((b) => JSON.stringify(b)));
      if (
        current.patch !== patch ||
        bases.some(
          (b) => known.has(identity(b)) && !oldBases.has(JSON.stringify(b)),
        ) ||
        current.mods.some((m) => incoming.get(m.id) !== JSON.stringify(m)) ||
        current.bases.some((b) => !baseSet.has(JSON.stringify(b)))
      )
        return quarantine(
          "Existing definition changed or missing for " + patch,
        );
      if (
        current.mods.length === mods.length &&
        current.bases.length === bases.length
      )
        return "Unchanged · " + patch;
    }
    return atomic(db, () => {
      let added = 0;
      const insert = db.prepare("INSERT OR IGNORE INTO facts VALUES(?,?)");
      function save(item: unknown) {
        const text = JSON.stringify(item),
          key = digest(text);
        added += Number(insert.run(key, text).changes);
        return key;
      }
      const manifest = JSON.stringify({
        meta,
        bases: bases.map(save),
        mods: mods.map(save),
      });
      db.prepare("INSERT INTO revisions VALUES(?,?,?,?)").run(
        revision,
        patch,
        manifest,
        digest(manifest),
      );
      read(revision);
      db.prepare(
        "INSERT INTO activations(patch,revision,previous) VALUES(?,?,?)",
      ).run(patch, revision, previous ?? null);
      return log(
        "Activated " +
          patch +
          " · " +
          revision.slice(0, 10) +
          " · " +
          added +
          " new records",
      );
    });
  }
  const last = () =>
    db
      .prepare(
        "SELECT * FROM activations WHERE undone=0 ORDER BY n DESC LIMIT 1",
      )
      .get();
  function rollback() {
    return atomic(db, () => {
      const row = last();
      if (!row) return "No update to undo";
      if (row.previous) read(String(row.previous));
      db.prepare("UPDATE activations SET undone=1 WHERE n=?").run(
        row.n ?? null,
      );
      return log(
        "Rolled back " +
          String(row.patch) +
          " · " +
          String(row.revision).slice(0, 10),
      );
    });
  }
  return {
    get,
    set,
    install,
    active,
    rollback,
    log,
    canUndo: () => !!last(),
    history: () =>
      db
        .prepare("SELECT at,message FROM history ORDER BY n DESC LIMIT 12")
        .all()
        .map((x) => ({ at: Number(x.at), message: String(x.message) })),
  };
}
