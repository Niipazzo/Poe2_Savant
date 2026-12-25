import type { DatabaseSync } from "node:sqlite";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { isDeepStrictEqual } from "node:util";
import { parseItem } from "./parser";
import { decode, record, type Evidence } from "./evidence";
import { isRecord, type Knowledge, type Observation } from "./records";
import { upgrade } from "./updates";

const schema = `
CREATE TABLE terms(id INTEGER PRIMARY KEY, value TEXT NOT NULL UNIQUE) STRICT;
CREATE TABLE bases(id INTEGER PRIMARY KEY, category INTEGER NOT NULL REFERENCES terms, name INTEGER NOT NULL REFERENCES terms, UNIQUE(category,name)) STRICT;
CREATE TABLE scopes(id INTEGER PRIMARY KEY, league INTEGER NOT NULL REFERENCES terms, patch INTEGER NOT NULL REFERENCES terms, UNIQUE(league,patch)) STRICT;
CREATE TABLE affixes(id INTEGER PRIMARY KEY, name INTEGER NOT NULL REFERENCES terms, side INTEGER NOT NULL REFERENCES terms,tier INTEGER NOT NULL,header INTEGER NOT NULL REFERENCES terms,template INTEGER NOT NULL REFERENCES terms, UNIQUE(name,side,tier,header,template)) STRICT;
CREATE TABLE affix_tags(affix INTEGER REFERENCES affixes,tag INTEGER REFERENCES terms,PRIMARY KEY(affix,tag)) STRICT, WITHOUT ROWID;
CREATE TABLE scans(id INTEGER PRIMARY KEY,key TEXT NOT NULL UNIQUE,base INTEGER REFERENCES bases,scope INTEGER NOT NULL REFERENCES scopes,level INTEGER,name TEXT NOT NULL,at INTEGER NOT NULL,revision INTEGER NOT NULL REFERENCES terms,original BLOB NOT NULL,trusted INTEGER NOT NULL,status TEXT NOT NULL,reviewed INTEGER NOT NULL,history BLOB) STRICT;
CREATE INDEX scan_status ON scans(status,reviewed,at DESC);CREATE INDEX scan_time ON scans(at DESC);
CREATE TABLE scan_mods(scan INTEGER REFERENCES scans,position INTEGER,affix INTEGER NOT NULL REFERENCES affixes,state INTEGER NOT NULL REFERENCES terms,reason INTEGER NOT NULL REFERENCES terms,source INTEGER REFERENCES terms,definition INTEGER REFERENCES terms,PRIMARY KEY(scan,position)) STRICT, WITHOUT ROWID;
CREATE INDEX by_affix ON scan_mods(affix);
CREATE TABLE scan_rolls(scan INTEGER,position INTEGER,slot INTEGER,value REAL NOT NULL,low REAL,high REAL,PRIMARY KEY(scan,position,slot),FOREIGN KEY(scan,position) REFERENCES scan_mods ON DELETE CASCADE) STRICT, WITHOUT ROWID;
CREATE VIEW learned_stats AS SELECT s.scope,s.base,m.affix,r.slot,count(DISTINCT s.id) samples,min(r.value) minimum,max(r.value) maximum FROM scans s JOIN scan_mods m ON m.scan=s.id JOIN terms t ON t.id=m.state LEFT JOIN scan_rolls r ON r.scan=m.scan AND r.position=m.position WHERE s.trusted=1 AND t.value IN ('Learned','Verified') GROUP BY s.scope,s.base,m.affix,r.slot;
CREATE TABLE observations(id INTEGER PRIMARY KEY,line INTEGER,key TEXT NOT NULL UNIQUE, family INTEGER NOT NULL REFERENCES terms,identity INTEGER REFERENCES terms,scope INTEGER NOT NULL REFERENCES scopes,source INTEGER REFERENCES terms,at INTEGER NOT NULL,text INTEGER NOT NULL REFERENCES terms,base INTEGER REFERENCES bases,details INTEGER REFERENCES terms,side INTEGER REFERENCES terms,tier INTEGER,header INTEGER REFERENCES terms) STRICT;
CREATE INDEX observation_family ON observations(family,at DESC);
CREATE TABLE observation_values(observation INTEGER REFERENCES observations,position INTEGER,value REAL NOT NULL,PRIMARY KEY(observation,position)) STRICT, WITHOUT ROWID;
CREATE TABLE snapshots(key TEXT PRIMARY KEY,body BLOB NOT NULL) STRICT;
`;
const compress = (value: string) => deflateRawSync(Buffer.from(value, "utf8"));
function unpack(blob: unknown) {
  if (!(blob instanceof Uint8Array)) throw Error("Missing compressed record");
  return inflateRawSync(blob, { maxOutputLength: 64 * 1024 * 1024 }).toString(
    "utf8",
  );
}
type Row = Record<string, unknown>;
export function normalized(db: DatabaseSync) {
  const insertTerm = db.prepare("INSERT OR IGNORE INTO terms(value) VALUES(?)");
  const termId = db.prepare("SELECT id FROM terms WHERE value=?");
  const termText = db.prepare("SELECT value FROM terms WHERE id=?");
  function term(value: string) {
    insertTerm.run(value);
    return Number(termId.get(value)!.id);
  }
  function optional(value?: string | null) {
    return value == null ? null : term(value);
  }
  function text(id: unknown) {
    const v = termText.get(Number(id))?.value;
    if (typeof v !== "string") throw Error("Missing term");
    return v;
  }
  function base(category: string, name: string) {
    const key = [term(category), term(name)];
    db.prepare("INSERT OR IGNORE INTO bases(category,name) VALUES(?,?)").run(
      ...key,
    );
    return Number(
      db
        .prepare("SELECT id FROM bases WHERE category=? AND name=?")
        .get(...key)!.id,
    );
  }
  function scope(league = "", patch = "") {
    const key = [term(league), term(patch)];
    db.prepare("INSERT OR IGNORE INTO scopes(league,patch) VALUES(?,?)").run(
      ...key,
    );
    return Number(
      db
        .prepare("SELECT id FROM scopes WHERE league=? AND patch=?")
        .get(...key)!.id,
    );
  }
  function readScope(id: unknown) {
    const s = db.prepare("SELECT * FROM scopes WHERE id=?").get(Number(id))!;
    return { league: text(s.league), patch: text(s.patch) };
  }
  function saveObservation(o: Observation) {
    const c = o.context;
    const details = c
      ? JSON.stringify([
          c.name,
          c.level,
          c.rarity,
          c.properties,
          c.requirements,
          c.restrictions,
        ])
      : null;
    const row = db
      .prepare(
        `INSERT INTO observations(key,family,identity,scope,source,at,text,base,details,side,tier,header,line) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
 ON CONFLICT(key) DO UPDATE SET line=excluded.line,family=excluded.family,identity=excluded.identity,scope=excluded.scope,source=excluded.source,at=excluded.at,text=excluded.text,base=excluded.base,details=excluded.details,side=excluded.side,tier=excluded.tier,header=excluded.header RETURNING id`,
      )
      .get(
        o.id,
        term(o.item),
        optional(o.identity),
        scope(o.league, o.patch),
        optional(o.source),
        o.at,
        term(o.text),
        c ? base(c.category, c.base ?? "") : null,
        optional(details),
        optional(c?.affix),
        c?.tier ?? null,
        optional(c?.evidence),
        o.line ?? null,
      )!;
    const id = Number(row.id);
    db.prepare("DELETE FROM observation_values WHERE observation=?").run(id);
    const insert = db.prepare("INSERT INTO observation_values VALUES(?,?,?)");
    o.values.forEach((v, i) => insert.run(id, i, v));
  }
  function observation(r: Row): Observation {
    const { league, patch } = readScope(r.scope);
    const o: Observation = {
      kind: "observation",
      id: String(r.key),
      item: text(r.family),
      at: Number(r.at),
      text: text(r.text),
      values: db
        .prepare(
          "SELECT value FROM observation_values WHERE observation=? ORDER BY position",
        )
        .all(Number(r.id))
        .map((v) => Number(v.value)),
    };
    if (r.line !== null) o.line = Number(r.line);
    if (league) o.league = league;
    if (patch) o.patch = patch;
    if (r.identity) o.identity = text(r.identity);
    if (r.source) o.source = text(r.source);
    if (r.details) {
      const b = db
        .prepare("SELECT * FROM bases WHERE id=?")
        .get(Number(r.base))!;
      const [name, level, rarity, properties, requirements, restrictions] =
        JSON.parse(text(r.details)) as [
          string,
          number,
          string,
          string[],
          string[],
          string[],
        ];
      o.context = {
        name,
        level,
        rarity,
        properties,
        requirements,
        restrictions,
        category: text(b.category),
        base: text(b.name) || null,
        affix: r.side ? text(r.side) : null,
        tier: r.tier === null ? null : Number(r.tier),
        evidence: r.header ? text(r.header) : null,
      };
    }
    if (!isRecord(o)) throw Error("Malformed observation");
    return o;
  }
  function observed(id: string) {
    const row = db.prepare("SELECT * FROM observations WHERE key=?").get(id);
    return row ? observation(row) : undefined;
  }
  const familyQuery = db.prepare(
    "SELECT * FROM observations WHERE family=(SELECT id FROM terms WHERE value=?) ORDER BY at DESC,id DESC",
  );
  function samples(key: string) {
    return familyQuery.all(key).map(observation);
  }

  function saveReport(e: Evidence) {
    const item = parseItem(e.text);
    if (item.status !== "Item") throw Error("Invalid original");
    const groups = new Map<number, typeof item.mods>();
    for (const m of item.mods) {
      if (["Implicit", "Enchant", "Rune"].includes(m.type ?? "")) continue;
      const lines = groups.get(m.instance) ?? [];
      lines.push(m);
      groups.set(m.instance, lines);
    }
    const blocks = [...groups.values()];
    const history =
      e.previous || e.notes.length || e.facts?.length
        ? compress(
            JSON.stringify({
              notes: e.notes,
              previous: e.previous,
              facts: e.facts,
            }),
          )
        : null;
    const status = e.checks.some((c) => c.state === "Conflict")
      ? "Conflict"
      : e.checks.some((c) => c.state === "Pending")
        ? "Pending"
        : e.checks.some((c) => c.state === "Learned")
          ? "Learned"
          : "Verified";
    const scan = Number(
      db
        .prepare(
          `INSERT INTO scans(key,base,scope,level,name,at,revision,original,trusted,status,reviewed,history) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)
 ON CONFLICT(key) DO UPDATE SET revision=excluded.revision,trusted=excluded.trusted,status=excluded.status,reviewed=excluded.reviewed,history=excluded.history RETURNING id`,
        )
        .get(
          e.id,
          base(item.category, item.base ?? ""),
          scope(e.scope.league, e.scope.patch),
          item.level,
          e.name,
          e.at,
          term(e.revision),
          compress(e.text),
          e.trustedScan ? 1 : 0,
          status,
          e.notes.length ? 1 : 0,
          history,
        )!.id,
    );
    db.prepare("DELETE FROM scan_mods WHERE scan=?").run(scan);
    const insert = db.prepare("INSERT INTO scan_mods VALUES(?,?,?,?,?,?,?)");
    const roll = db.prepare("INSERT INTO scan_rolls VALUES(?,?,?,?,?,?)");
    e.checks.forEach((c, i) => {
      const lines =
        blocks.length === e.checks.length
          ? blocks[i]!
          : (blocks.find(
              (group) =>
                (group[0]?.evidence?.match(/"([^"]+)"/)?.[1] ??
                  group[0]?.text) === c.name,
            ) ?? []);
      const first = lines[0],
        header = first?.evidence ?? "";
      const template = lines
        .map((l) => l.text.replace(/[+-]?\d+(?:\.\d+)?(\([^()]+\))?/g, "#$1"))
        .join("\n");
      const key = [
        term(c.name),
        term(first?.type ?? ""),
        first?.tier ?? 0,
        term(header),
        term(template),
      ];
      db.prepare(
        "INSERT OR IGNORE INTO affixes(name,side,tier,header,template) VALUES(?,?,?,?,?)",
      ).run(...key);
      const affix = Number(
        db
          .prepare(
            "SELECT id FROM affixes WHERE name=? AND side=? AND tier=? AND header=? AND template=?",
          )
          .get(...key)!.id,
      );
      const tags =
        header
          .split(" — ")[1]
          ?.replace(/\s*\}$/, "")
          .split(",") ?? [];
      for (const tag of tags)
        if (tag.trim())
          db.prepare("INSERT OR IGNORE INTO affix_tags VALUES(?,?)").run(
            affix,
            term(tag.trim()),
          );
      insert.run(
        scan,
        i,
        affix,
        term(c.state),
        term(c.reason),
        optional(c.source),
        optional(c.definition),
      );
      let slot = 0;
      for (const line of lines) {
        const matches = [
          ...line.text.matchAll(
            /[+-]?\d+(?:\.\d+)?(?:\(([+-]?\d+(?:\.\d+)?)[–—-]([+-]?\d+(?:\.\d+)?)\))?/g,
          ),
        ];
        line.values.forEach((v, j) => {
          const m = matches[j];
          roll.run(
            scan,
            i,
            slot++,
            v,
            m?.[1] ? Number(m[1]) : null,
            m?.[2] ? Number(m[2]) : null,
          );
        });
      }
    });
  }
  function report(row: Row) {
    const checks = db
      .prepare(
        "SELECT m.*,a.name FROM scan_mods m JOIN affixes a ON a.id=m.affix WHERE scan=? ORDER BY position",
      )
      .all(Number(row.id))
      .map((c) => ({
        name: text(c.name),
        state: text(c.state) as Evidence["checks"][number]["state"],
        reason: text(c.reason),
        ...(c.source ? { source: text(c.source) } : {}),
        ...(c.definition ? { definition: text(c.definition) } : {}),
      }));
    const history = row.history
      ? (JSON.parse(unpack(row.history)) as Pick<
          Evidence,
          "notes" | "previous" | "facts"
        >)
      : { notes: [] };
    return record({
      id: String(row.key),
      name: String(row.name),
      text: unpack(row.original),
      scope: readScope(row.scope),
      revision: text(row.revision),
      checks,
      at: Number(row.at),
      ...history,
      ...(row.trusted ? { trustedScan: true } : {}),
    });
  }
  function save(k: Knowledge) {
    if (k.kind === "observation") {
      saveObservation(k);
      return true;
    }
    if (k.kind !== "modifier") return false;
    if (k.classification === "ModifierEvidence") {
      saveReport(decode(k));
      return true;
    }
    if (k.classification === "PoolReference") {
      db.prepare("INSERT OR REPLACE INTO snapshots VALUES(?,?)").run(
        k.id,
        compress(JSON.stringify(k)),
      );
      return true;
    }
    return false;
  }
  function snapshot(row: Row) {
    const k: unknown = JSON.parse(unpack(row.body));
    if (!isRecord(k)) throw Error("Invalid snapshot");
    return k;
  }
  function get(kind: string, id: string) {
    if (kind === "observation") return observed(id);
    if (kind === "modifier") {
      const row = db.prepare("SELECT * FROM scans WHERE key=?").get(id);
      if (row) return report(row);
      const ref = db.prepare("SELECT body FROM snapshots WHERE key=?").get(id);
      if (ref) return snapshot(ref);
    }
  }
  function find(kind: string, key: string) {
    if (kind === "observation") return samples(key);
    if (kind === "modifier" && key === "ModifierEvidence")
      return db
        .prepare("SELECT * FROM scans ORDER BY at DESC,id DESC")
        .all()
        .map(report);
    if (kind === "modifier" && key === "PoolReference")
      return db.prepare("SELECT body FROM snapshots").all().map(snapshot);
  }
  function page(mode: string, offset: number) {
    const where =
      mode === "All"
        ? ""
        : mode === "Reviewed"
          ? "WHERE reviewed=1"
          : mode === "Verified"
            ? "WHERE status='Verified'"
            : mode === "Learned"
              ? "WHERE status='Learned'"
              : mode === "Pending"
                ? "WHERE status='Pending'"
                : "WHERE status='Conflict' AND reviewed=0";
    const counts: Record<string, number> = {
      All: 0,
      Reviewed: 0,
      Conflicts: 0,
    };
    for (const row of db
      .prepare(
        "SELECT status,reviewed,count(*) n FROM scans GROUP BY status,reviewed",
      )
      .all()) {
      const n = Number(row.n),
        key = String(row.status);
      counts.All! += n;
      if (row.reviewed) counts.Reviewed! += n;
      if (key === "Conflict") {
        if (!row.reviewed) counts.Conflicts! += n;
      } else counts[key] = (counts[key] ?? 0) + n;
    }
    const items = db
      .prepare(
        "SELECT * FROM scans " +
          where +
          " ORDER BY at DESC,id DESC LIMIT 12 OFFSET ?",
      )
      .all(offset)
      .map(report);
    return { counts, items };
  }
  function recheck(patch: string, revision: string) {
    return db
      .prepare(
        "SELECT s.* FROM scans s JOIN scopes p ON s.scope=p.id JOIN terms t ON t.id=p.patch JOIN terms r ON r.id=s.revision JOIN terms l ON l.id=p.league WHERE t.value=? AND r.value<>? AND s.trusted=1 AND l.value<>'' ORDER BY s.id LIMIT 12",
      )
      .all(patch, revision)
      .map(report);
  }
  function gameScans(
    league: string,
    patch: string,
    variant: [string, string] | null,
  ) {
    const sql =
      "SELECT s.* FROM scans s JOIN scopes p ON s.scope=p.id JOIN terms l ON l.id=p.league JOIN terms t ON t.id=p.patch JOIN bases b ON b.id=s.base WHERE l.value=? AND t.value=? AND s.trusted=0";
    const rows = variant
      ? db
          .prepare(
            sql +
              " AND b.category=(SELECT id FROM terms WHERE value=?) AND b.name=(SELECT id FROM terms WHERE value=?) ORDER BY s.id",
          )
          .all(league, patch, ...variant)
      : db.prepare(sql + " ORDER BY s.id").all(league, patch);
    return rows.map(report);
  }
  return {
    get,
    save,
    find,
    observed,
    saveObservation,
    page,
    recheck,
    gameScans,
  };
}
export function normalizeDatabase(
  db: DatabaseSync,
  path: string,
  fresh = false,
) {
  if (fresh) {
    db.exec("BEGIN;" + schema + "PRAGMA user_version=2;COMMIT");
    return;
  }
  upgrade(db, path, 2, () => {
    db.exec(schema);
    const store = normalized(db);
    const remove = db.prepare("DELETE FROM records WHERE kind=? AND id=?");
    const rows = db.prepare(
      "SELECT rowid,data FROM records WHERE rowid>? AND (kind='observation' OR (kind='modifier' AND lookup IN ('ModifierEvidence','PoolReference'))) ORDER BY rowid LIMIT 100",
    );
    let last = Number.MIN_SAFE_INTEGER;
    for (;;) {
      const batch = rows.all(last);
      if (!batch.length) break;
      for (const row of batch) {
        last = Number(row.rowid);
        const k: unknown = JSON.parse(String(row.data));
        if (!isRecord(k) || !store.save(k))
          throw Error("Unsupported migration record");
        const copy = store.get(k.kind, k.id);
        if (
          !copy ||
          !(k.kind === "modifier" && k.classification === "ModifierEvidence"
            ? isDeepStrictEqual(decode(k), decode(copy))
            : isDeepStrictEqual(k, copy))
        )
          throw Error("Migration mismatch");
        remove.run(k.kind, k.id);
      }
    }
    if (db.prepare("PRAGMA foreign_key_check").get())
      throw Error("Broken references");
  });
}
