import { createHash } from "node:crypto";
import { mkdirSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { baseline, capabilities, type Selection } from "./release";
const manifest = z.strictObject({
  sequence: z.number().int().positive(),
  build: z.string().regex(/^[1-9][0-9]{0,15}$/),
  version: z.string().regex(/^[0-9]+(?:[.][0-9]+)+(?:[a-z]+)?$/),
  patch: z.string().regex(/^[0-9]+[.][0-9]+$/),
  league: z
    .string()
    .min(1)
    .max(64)
    .refine((v) => v.trim() === v),
  format: z.literal("catalogue-v1").optional(),
  knowledge: z.string().regex(/^[a-f0-9]{64}$/),
  capabilities: z.array(z.enum(capabilities)).min(1),
  source: z.url({ protocol: /^https$/ }),
  permission: z.literal("private-local"),
  checked: z.iso.date(),
  verified: z.literal(true),
});
export function approveRelease(
  body: string,
  pin: string,
  prior: { sequence: number; id: string } = baseline,
  today = new Date().toISOString().slice(0, 10),
): Selection {
  const id = createHash("sha256").update(body).digest("hex");
  if (id !== pin) throw Error("Unapproved release");
  const m = manifest.parse(JSON.parse(body));
  if (
    m.checked > today ||
    m.sequence < prior.sequence ||
    (m.sequence === prior.sequence && prior.id !== id) ||
    new Set(m.capabilities).size !== m.capabilities.length ||
    (!m.format &&
      (m.knowledge !== baseline.knowledge ||
        m.capabilities.length !== capabilities.length)) ||
    !m.version.startsWith(m.patch + ".")
  )
    throw Error("Incompatible or stale release");
  const { build, version, patch, league, sequence, knowledge } = m;
  return Object.freeze({
    ...(m.format
      ? {
          format: m.format,
          provenance: {
            source: m.source,
            checked: m.checked,
            reuse: m.permission,
          },
        }
      : {}),
    game: Object.freeze({ build, version, patch, league }),
    id,
    sequence,
    knowledge,
    capabilities: Object.freeze(m.capabilities),
    blocked: false,
  });
}
function highWater(db: DatabaseSync) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS releases(sequence INTEGER PRIMARY KEY,id TEXT UNIQUE,body TEXT NOT NULL)",
  );
  const row = db
    .prepare("SELECT sequence,id FROM releases ORDER BY sequence DESC LIMIT 1")
    .get();
  return row
    ? { sequence: Number(row.sequence), id: String(row.id) }
    : baseline;
}
function read(home: string, db: DatabaseSync) {
  const prior = highWater(db);
  const file = join(home, "release.json"),
    pin = join(home, "release-approval.sha256");
  if (!prior.sequence && !existsSync(file) && !existsSync(pin))
    return { approved: baseline, body: "" };
  const body = readFileSync(file, "utf8");
  const approved = approveRelease(
    body,
    readFileSync(pin, "utf8").trim(),
    prior,
  );
  if (approved.format) packageBody(home, approved);
  return { approved, body };
}
export function resolveRelease(home: string): Selection {
  if (!existsSync(home)) return baseline;
  const db = new DatabaseSync(join(home, "active-knowledge.sqlite"));
  try {
    return read(home, db).approved;
  } catch {
    return Object.freeze({ ...baseline, blocked: true, id: "blocked" });
  } finally {
    db.close();
  }
}
// Recheck the independent approval in the knowledge transaction before publishing.
export function commitRelease(
  home: string,
  db: DatabaseSync,
  selection: Selection,
) {
  if (selection.blocked) return;
  const { approved, body } = read(home, db);
  if (approved.id !== selection.id)
    throw Error("Release changed during activation");
  if (approved.sequence)
    db.prepare("INSERT OR IGNORE INTO releases VALUES(?,?,?)").run(
      approved.sequence,
      approved.id,
      body,
    );
}

export function evidenceDirectory(home: string, revision: string) {
  if (!/^[a-f0-9]{64}$/.test(revision))
    throw Error("Invalid evidence revision");
  const dir = join(home, "evidence", revision);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function packageBody(home: string, selection: Selection) {
  const bytes = readFileSync(join(home, "knowledge-package.json"));
  if (createHash("sha256").update(bytes).digest("hex") !== selection.knowledge)
    throw Error("Unapproved package");
  return JSON.parse(bytes.toString("utf8")) as unknown;
}
