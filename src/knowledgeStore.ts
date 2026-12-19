import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { release } from "./gameContext";
import { facts, resolveKnowledge, seed, type Entity } from "./knowledge";
import { names } from "./exchangeCatalogue";
import { resourceNames } from "./resources";
import type { catalogue } from "./definitions";
import type { Pool } from "./pools";

export const hash = (body: string) =>
  createHash("sha256").update(body).digest("hex");
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const review = z
  .strictObject({
    build: z.literal(release.build),
    patch: z.literal(release.patch),
    parent: digest,
    source: z.url({ protocol: /^https$/ }),
    checked: z.iso.date(),
    permission: z.literal("private-local"),
    verified: z.literal(true),
    remove: z.array(
      z.strictObject({
        id: z.string().min(1),
        reason: z.enum(["removed", "deprecated"]),
      }),
    ),
    replacement: digest.optional(),
    rollback: digest.optional(),
  })
  .refine((x) => !(x.replacement && x.rollback));
function identity(row: Entity) {
  switch (row.kind) {
    case "modifier":
      return [
        row.kind,
        row.tier?.id,
        row.definition?.group,
        row.definition?.name,
      ];
    case "base":
      return [row.kind, row.category, row.name];
    default:
      return [row.kind, row.name];
  }
}
function complete(old: Entity[], next: Entity[]) {
  const map = new Map(next.map((row) => [row.id, row]));
  for (const prior of old) {
    const row = map.get(prior.id);
    if (
      !row ||
      JSON.stringify(identity(prior)) !== JSON.stringify(identity(row))
    )
      throw Error("Missing or reassigned identity " + prior.id);
    if (
      prior.kind === "base" &&
      row.kind === "base" &&
      ((prior.defence && !row.defence) ||
        (prior.tags.length && !row.tags.length))
    )
      throw Error("Incomplete base");
  }
}
const registry = new Map([...resourceNames, ...names]);
export function loadKnowledge(
  home: string,
  book: typeof catalogue,
  pool: Pool,
) {
  if (pool.patch !== release.patch || pool.league !== null)
    throw Error("Incompatible knowledge");
  const file = (name: string) => join(home, "knowledge-" + name + ".json");
  const db = new DatabaseSync(join(home, "active-knowledge.sqlite"));
  try {
    db.exec(
      "BEGIN IMMEDIATE; CREATE TABLE IF NOT EXISTS snapshots(id TEXT PRIMARY KEY,body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS reviews(n INTEGER PRIMARY KEY,id TEXT UNIQUE,body TEXT NOT NULL,active TEXT NOT NULL,status TEXT NOT NULL)",
    );
    function save(rows: Entity[]) {
      const body = JSON.stringify(rows),
        id = hash(body);
      db.prepare("INSERT OR IGNORE INTO snapshots VALUES(?,?)").run(id, body);
      return id;
    }
    function read(id: string) {
      const body = db
        .prepare("SELECT body FROM snapshots WHERE id=?")
        .get(id)?.body;
      if (typeof body !== "string" || hash(body) !== id)
        throw Error("Unavailable snapshot");
      return facts.parse(JSON.parse(body));
    }
    const history = db.prepare("SELECT * FROM reviews ORDER BY n").all();
    const removed = new Set<string>();
    for (const record of history) {
      if (typeof record.body !== "string" || hash(record.body) !== record.id)
        throw Error("Invalid knowledge history");
      const entry = review.parse(JSON.parse(record.body));
      for (const r of entry.remove) removed.add(r.id);
    }
    const last = history.at(-1);
    let rows = last ? read(String(last.active)) : seed(book, pool, registry);
    let id = save(rows);
    const key = () =>
      hash(JSON.stringify([release.build, id, [...removed].sort()]));
    let status = String(last?.status ?? "Bundled reference");
    let locked = !!last;
    const incoming = existsSync(file("review"))
      ? readFileSync(file("review"), "utf8")
      : "";
    const approved = existsSync(file("approval"))
      ? readFileSync(file("approval"), "utf8").trim()
      : "";
    if (incoming && !history.some((record) => record.id === hash(incoming))) {
      try {
        if (hash(incoming) !== approved) throw Error("Not approved");
        const change = review.parse(JSON.parse(incoming));
        if (change.parent !== key()) throw Error("Stale parent");
        const known = new Set(rows.map((row) => row.id));
        for (const r of change.remove)
          if (!known.delete(r.id) || removed.has(r.id))
            throw Error("Unknown or duplicate removal");
        // Confirmations are independent of the replacement. Never roll them back with a bad payload.
        for (const r of change.remove) removed.add(r.id);
        status = "Confirmed exclusions";
        try {
          if (change.replacement || change.rollback) {
            const candidate = change.rollback
              ? read(change.rollback)
              : (() => {
                  const body = readFileSync(file("replacement"), "utf8");
                  if (hash(body) !== change.replacement)
                    throw Error("Checksum mismatch");
                  return facts.parse(JSON.parse(body));
                })();
            if (!change.rollback) complete(rows, candidate);
            else {
              const target = new Set(candidate.map((row) => row.id));
              complete(
                rows.filter((row) => target.has(row.id)),
                candidate,
              );
              for (const row of rows)
                if (!target.has(row.id)) throw Error("Unsafe rollback");
            }
            resolveKnowledge(candidate, removed, pool, "validation");
            id = save(candidate);
            rows = candidate;
            status = change.rollback ? "Rolled back" : "Activated";
          }
        } catch {
          status = "Quarantined replacement or unsafe rollback";
        }
        locked = true;
        db.prepare(
          "INSERT INTO reviews(id,body,active,status) VALUES(?,?,?,?)",
        ).run(hash(incoming), incoming, id, status);
      } catch {
        status = "Quarantined review";
      }
    }
    const selection = resolveKnowledge(rows, removed, pool, key());
    db.exec("COMMIT");
    if (existsSync(file("export-request")))
      writeFileSync(file("export"), JSON.stringify(rows, null, 2));
    writeFileSync(
      file("status"),
      JSON.stringify(
        {
          status,
          parent: key(),
          snapshot: id,
          build: release.build,
          patch: release.patch,
          removed: [...removed],
          source: pool.source,
          reuse: pool.reuse,
        },
        null,
        2,
      ),
    );
    return { ...selection, locked, status };
  } finally {
    db.close();
  }
}
