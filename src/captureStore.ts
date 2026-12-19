import { DatabaseSync } from "node:sqlite";
import {
  classify,
  identity,
  units,
  type CaptureCommand,
  type Context,
  type Evidence,
  type Row,
  type Search,
} from "./capture";
export function openCaptures(file: string) {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA busy_timeout=3000");
  const version = db.prepare("PRAGMA user_version").get()?.user_version;
  if (version !== 0 && version !== 1) {
    db.close();
    throw Error("Unsupported capture schema");
  }
  db.exec(`PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS asks(id INTEGER PRIMARY KEY AUTOINCREMENT, fingerprint TEXT NOT NULL, payload TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS overlap(ask INTEGER REFERENCES asks(id) ON DELETE CASCADE, at INTEGER, search TEXT);
 CREATE INDEX IF NOT EXISTS fingerprint ON asks(fingerprint);
 `);
  if (version === 0) db.exec("PRAGMA user_version=1");
  const parse = (r: Record<string, unknown>) => ({
    ...(JSON.parse(String(r.payload)) as Evidence),
    id: Number(r.id),
  });
  const write = (e: Evidence) =>
    db
      .prepare("UPDATE asks SET payload=?,fingerprint=? WHERE id=?")
      .run(
        JSON.stringify(e),
        JSON.stringify([
          e.context.league,
          e.context.patch,
          identity(e),
          e.tiers,
        ]),
        e.id,
      );
  function save(context: Context, search: Search, rows: Row[]) {
    db.exec("BEGIN IMMEDIATE");
    let added = 0;
    try {
      const used = new Set<number>();
      for (const row of rows) {
        const key = JSON.stringify([
          context.league,
          context.patch,
          identity(row),
          row.tiers,
        ]);
        const prior = db
          .prepare("SELECT * FROM asks WHERE fingerprint=? ORDER BY id")
          .all(key)
          .map(parse);
        const old = prior.find(
          (e) =>
            !used.has(e.id) &&
            context.at >= e.last &&
            context.at - e.last <= 3600000 &&
            context.league,
        );
        if (old) {
          used.add(old.id);
          db.prepare("INSERT INTO overlap(ask,at,search) VALUES(?,?,?)").run(
            old.id,
            context.at,
            JSON.stringify(search),
          );
          write({
            ...old,
            seen: old.seen + 1,
            last: context.at,
            ambiguous: true,
          });
          continue;
        }
        const next: Evidence = {
          ...row,
          initialConfidence: classify(row),
          kind: "ask",
          version: 1,
          context,
          search,
          id: 0,
          reviewed: false,
          ambiguous: prior.length > 0,
          seen: 1,
          last: context.at,
        };
        const result = db
          .prepare("INSERT INTO asks(fingerprint,payload) VALUES(?,?)")
          .run(key, JSON.stringify(next));
        used.add(Number(result.lastInsertRowid));
        added++;
      }
      db.exec("COMMIT");
      return added;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function change(c: Exclude<CaptureCommand, { enable: boolean }>) {
    if (!c || typeof c !== "object") throw Error("Invalid request");
    if ("remove" in c && Number.isSafeInteger(c.remove)) {
      db.prepare("DELETE FROM asks WHERE id=?").run(c.remove);
      return;
    }
    const valid = (s: string) =>
      typeof s === "string" &&
      /^[a-zA-Z0-9+'% .():,\-]{1,120}$/.test(s) &&
      !!s.trim();
    if (
      !("edit" in c) ||
      !Number.isSafeInteger(c.edit) ||
      !valid(c.name) ||
      !valid(c.base) ||
      !Number.isInteger(c.level) ||
      c.level < 1 ||
      c.level > 100 ||
      !Number.isFinite(c.amount) ||
      c.amount <= 0 ||
      !valid(c.unit) ||
      !Array.isArray(c.mods) ||
      !c.mods.length ||
      c.mods.length > 24 ||
      !c.mods.every(valid) ||
      (c.quality != null &&
        !/^QUALITY \([A-Z ]{1,60}\): \+\d{1,3}%$/.test(c.quality)) ||
      (c.corrupted != null && c.corrupted !== true) ||
      (c.tiers !== undefined &&
        (!Array.isArray(c.tiers) ||
          c.tiers.length !== c.mods.length ||
          !c.tiers.every(
            (t) =>
              t === null || (typeof t === "string" && /^[PS]\d{1,2}$/.test(t)),
          )))
    )
      throw Error("Invalid edit");
    const r = db.prepare("SELECT * FROM asks WHERE id=?").get(c.edit);
    if (!r) throw Error("Missing observation");
    const old = parse(r);
    if (
      !units.includes(c.unit) &&
      !Object.values(old.context.ledger?.labels ?? {}).includes(c.unit)
    )
      throw Error("Invalid currency");
    write({
      ...old,
      quality: c.quality === undefined ? old.quality : c.quality,
      corrupted: c.corrupted === undefined ? old.corrupted : c.corrupted,
      name: c.name,
      base: c.base,
      level: c.level,
      amount: c.amount,
      unit: c.unit,
      mods: c.mods,
      tiers:
        c.tiers ??
        c.mods.map((m, i) =>
          old.mods[i] === m ? (old.tiers[i] ?? null) : null,
        ),
      initialConfidence: old.initialConfidence ?? classify(old),
      reviewed: true,
      reviewedAt: Date.now(),
      agreement: false,
      verifiedPrice: false,
    });
  }
  return {
    save,
    change,
    close: () => db.close(),
    list: () =>
      db.prepare("SELECT * FROM asks ORDER BY id DESC").all().map(parse),
  };
}
