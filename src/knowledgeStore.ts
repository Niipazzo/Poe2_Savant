import { reviewedSource, markActive } from "./poolStorage";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { selection as manifest, requireBuild, blockRelease } from "./release";
import { commitRelease, packageBody } from "./releaseStore";
import { release } from "./gameContext";
import {
  impactReview,
  modifierGroups,
  withActions,
  withClasses,
  facts,
  resolveKnowledge,
  seed,
  type Entity,
} from "./knowledge";
import { names } from "./exchangeCatalogue";
import { resourceNames } from "./resources";
import type { catalogue } from "./definitions";
import type { Pool } from "./pools";

export const hash = (body: string) =>
  createHash("sha256").update(body).digest("hex");
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const binding = {
  league: z.string().min(1).optional(),
  manifest: digest.optional(),
};
const scope = manifest.sequence
  ? { league: release.league, manifest: manifest.id }
  : {};
function belongs(row: {
  build: string;
  patch: string;
  league?: string | undefined;
  manifest?: string | undefined;
}) {
  return (
    row.build === release.build &&
    row.patch === release.patch &&
    (row.league ?? (manifest.sequence ? undefined : release.league)) ===
      release.league &&
    row.manifest === scope.manifest
  );
}
const review = z
  .strictObject({
    ...binding,
    build: z.string().min(1),
    patch: z.string().min(1),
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
    delta: digest.optional(),
    replacement: digest.optional(),
    rollback: digest.optional(),
  })
  .refine(
    (x) => [x.delta, x.replacement, x.rollback].filter(Boolean).length <= 1,
  );
const snapshot = z.strictObject({
  ...binding,
  build: z.literal(release.build),
  patch: z.literal(release.patch),
  source: z.string().min(1),
  checked: z.iso.date(),
  reuse: z.string().min(1),
  rules: digest.optional(),
  origin: z.string().min(1),
  retiredGroups: z.array(z.string().min(1)).optional(),
  exclusions: z
    .array(
      z.strictObject({
        id: z.string(),
        name: z.string(),
        category: z.string().optional(),
        label: z.string().optional(),
      }),
    )
    .optional(),
  rows: facts,
});
type Snapshot = z.infer<typeof snapshot>;
function identity(row: Entity) {
  switch (row.kind) {
    case "interaction":
    case "archetype":
    case "build":
    case "strategy":
    case "recipe":
    case "action":
      return [row.kind, row.id];
    case "modifier":
      return [
        row.kind,
        row.tier?.id,
        row.tier?.group,
        row.tier?.side,
        row.tier?.name,
        row.definition?.side,
        row.definition?.group,
        row.definition?.name,
      ];
    case "class":
      return [row.kind, row.name, row.grammar, row.rareSlots];
    case "base":
      return [row.kind, row.category, row.name];
    default:
      return [row.kind, row.name];
  }
}
function rules(rows: Entity[]) {
  return JSON.stringify(
    facts.parse(rows).map((row) => {
      if ("label" in row) delete row.label;
      return row;
    }),
  );
}
function complete(old: Entity[], next: Entity[], removed: ReadonlySet<string>) {
  const map = new Map(next.map((row) => [row.id, row]));
  for (const prior of old) {
    const row = map.get(prior.id);
    if (!row && removed.has(prior.id)) continue;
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
import { operations } from "./actionPrograms";
export function unsupportedEffect(rows: readonly Entity[]) {
  for (const row of rows)
    if (row.kind === "action")
      for (const effect of row.effects) {
        const v = effect.version ?? 1;
        if (!operations.has(v === 1 ? effect.op : effect.op + "@" + v)) {
          const id = /^[a-z0-9._:-]{1,100}$/i.test(row.id) ? row.id : "Action";
          return (
            id +
            " requires unsupported effect " +
            effect.op.slice(0, 80) +
            " version " +
            v +
            ". Install a compatible client or restore a reviewed package."
          );
        }
      }
  return "";
}
const registry = new Map([...resourceNames, ...names]);
export function loadKnowledge(
  home: string,
  book: typeof catalogue,
  pool: Pool,
  detected?: import("./gameContext").GameVersion,
  expected?: string,
) {
  requireBuild(detected);
  if (
    !manifest.format &&
    (pool.patch !== release.patch ||
      pool.league !== null ||
      !reviewedSource(pool))
  )
    throw Error("Incompatible knowledge");
  const file = (name: string) => join(home, "knowledge-" + name + ".json");
  const db = new DatabaseSync(join(home, "active-knowledge.sqlite"));
  try {
    db.exec(
      "BEGIN IMMEDIATE; CREATE TABLE IF NOT EXISTS snapshots(id TEXT PRIMARY KEY,body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS reviews(n INTEGER PRIMARY KEY,id TEXT UNIQUE,body TEXT NOT NULL,active TEXT NOT NULL,status TEXT NOT NULL)",
    );
    function save(value: Snapshot) {
      const body = JSON.stringify(value),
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
      const record = snapshot.parse(JSON.parse(body));
      if (!belongs(record)) throw Error("Cross-release rollback");
      return {
        ...record,
        rows: manifest.format
          ? record.rows
          : withClasses(withActions(record.rows)),
      };
    }
    const history = db.prepare("SELECT * FROM reviews ORDER BY n").all();
    const removed = new Set<string>();
    let last: (typeof history)[number] | undefined;
    for (const record of history) {
      if (typeof record.body !== "string" || hash(record.body) !== record.id)
        throw Error("Invalid knowledge history");
      const entry = review.parse(JSON.parse(record.body));
      if (belongs(entry)) last = record;
      for (const r of entry.remove) removed.add(r.id);
    }

    let diagnostic = "";
    let initial: Entity[] = [];
    {
      try {
        const bundled = manifest.format
          ? undefined
          : seed(book, pool, registry);
        const candidate = facts
          .nonempty()
          .parse(bundled ?? packageBody(home, manifest));
        diagnostic = unsupportedEffect(candidate);
        resolveKnowledge(candidate, removed, pool, "validation");
        // Historical seed pins hash the original object order before schema normalization.
        initial = bundled ?? candidate;
        diagnostic = "";
      } catch {
        if (!manifest.format) throw Error("Invalid bundled catalogue");
        // A reviewed digest alone cannot establish semantic compatibility.
        // Leave the previous release untouched and disable the rejected scope.
        diagnostic ||=
          "Package validation failed. Check the reviewed package and installed build before restarting.";
        blockRelease();
        last = undefined;
      }
    }
    if (
      !manifest.format &&
      manifest.sequence &&
      hash(JSON.stringify(initial)) !== manifest.knowledge
    )
      throw Error("Unapproved seed");
    const starter = snapshot.parse({
      ...scope,
      build: release.build,
      patch: release.patch,
      source: pool.source,
      reuse: pool.reuse,
      checked: pool.checked,
      origin: manifest.format ? manifest.knowledge : pool.revision,
      ...manifest.provenance,
      rows: initial,
    });
    const starterId = hash(JSON.stringify(starter));
    let current = last ? read(String(last.active)) : starter;
    let id = last
      ? String(last.active)
      : manifest.blocked
        ? starterId
        : save(current);
    let rows = manifest.format ? current.rows : withClasses(current.rows);
    const key = (snapshotId = id) =>
      hash(
        JSON.stringify([
          ...(manifest.sequence ? [manifest.id] : []),
          release.build,
          snapshotId,
          [...removed].sort(),
        ]),
      );
    let status = String(last?.status ?? "Bundled reference");
    let accepted = false;
    const incoming = existsSync(file("review"))
      ? readFileSync(file("review"), "utf8")
      : "";
    const approved = existsSync(file("approval"))
      ? readFileSync(file("approval"), "utf8").trim()
      : "";
    if (
      expected &&
      (manifest.blocked ||
        hash(incoming) !== expected ||
        approved !== expected ||
        review.parse(JSON.parse(incoming)).parent !== key())
    )
      throw Error("Stale activation");
    if (
      !manifest.blocked &&
      incoming &&
      !history.some((record) => record.id === hash(incoming))
    ) {
      try {
        if (hash(incoming) !== approved) throw Error("Not approved");
        const change = review.parse(JSON.parse(incoming));
        if (!belongs(change) || change.parent !== key())
          throw Error("Stale parent");
        const known = new Set(rows.map((row) => row.id));
        for (const r of change.remove)
          if (!known.delete(r.id) || removed.has(r.id))
            throw Error("Unknown or duplicate removal");
        // Confirmations are independent of the replacement. Never roll them back with a bad payload.
        for (const r of change.remove) removed.add(r.id);
        status = "Confirmed exclusions";
        try {
          if (change.delta || change.replacement || change.rollback) {
            const proposed = change.rollback
              ? read(change.rollback)
              : (() => {
                  const body = readFileSync(
                    file(change.delta ? "delta" : "replacement"),
                    "utf8",
                  );
                  const origin = change.delta ?? change.replacement;
                  if (hash(body) !== origin) throw Error("Checksum mismatch");
                  const incoming = facts.parse(JSON.parse(body));
                  const keys = new Set(incoming.map((r) => r.id));
                  if (keys.size !== incoming.length)
                    throw Error("Duplicate update");
                  const merged = change.delta
                    ? [...rows.filter((r) => !keys.has(r.id)), ...incoming]
                    : incoming;
                  return snapshot.parse({
                    ...scope,
                    build: change.build,
                    patch: change.patch,
                    source: change.source,
                    reuse: change.permission,
                    checked: change.checked,
                    origin,
                    rows: merged,
                  });
                })();
            complete(rows, proposed.rows, removed);
            if (!change.rollback) {
              const excluded = new Map(
                current.exclusions?.map((x) => [x.id, x]),
              );
              for (const old of rows)
                if (
                  removed.has(old.id) &&
                  (old.kind === "currency" || old.kind === "base")
                )
                  excluded.set(old.id, {
                    id: old.id,
                    name: old.name,
                    label: old.label,
                    ...(old.kind === "base" ? { category: old.category } : {}),
                  });
              // A physically removed tier may still be named by a surviving build.
              // Retain its group for validation only, never for rolling or scoring.
              const retiredGroups = new Set(current.retiredGroups);
              for (const old of rows)
                if (removed.has(old.id))
                  for (const group of modifierGroups(old))
                    retiredGroups.add(group);
              if (retiredGroups.size)
                proposed.retiredGroups = [...retiredGroups].sort();
              if (excluded.size) proposed.exclusions = [...excluded.values()];
            }
            diagnostic = unsupportedEffect(proposed.rows);
            const next = resolveKnowledge(
              proposed.rows,
              removed,
              pool,
              "validation",
              undefined,
              proposed.retiredGroups,
            );
            diagnostic = "";
            if (change.rollback) {
              const prior = resolveKnowledge(
                rows,
                removed,
                pool,
                "prior",
                undefined,
                current.retiredGroups,
              );
              for (const excluded of prior.retired)
                if (!next.retired.has(excluded)) throw Error("Unsafe rollback");
            }
            // Display changes update review history without invalidating evidence or sessions.
            if (!change.rollback && rules(rows) === rules(proposed.rows))
              proposed.rules = current.rules ?? id;
            id = change.rollback ?? save(proposed);
            current = proposed;
            rows = current.rows;
            status = change.rollback ? "Rolled back" : "Activated";
          }
        } catch {
          status = "Quarantined replacement or unsafe rollback";
        }
        if (change.remove.length || !status.startsWith("Quarantined"))
          accepted = true;
      } catch {
        status = "Quarantined review";
      }
    }
    if (accepted)
      db.prepare(
        "INSERT INTO reviews(id,body,active,status) VALUES(?,?,?,?)",
      ).run(hash(incoming), incoming, id, status);
    if (manifest.blocked)
      status = "Unapproved release or build. Manual Review.";
    const { source, reuse, checked, origin } = current;
    const selection = resolveKnowledge(
      rows,
      removed,
      { ...pool, source, reuse, checked },
      key(current.rules ?? id),
      undefined,
      current.retiredGroups,
    );
    for (const x of current.exclusions ?? []) {
      if (x.category) selection.blockedBases.add(x.category + ":" + x.name);
      else {
        selection.blocked.add(x.name);
        if (x.label) selection.blocked.add(x.label);
      }
    }
    commitRelease(home, db, manifest);
    db.exec("COMMIT");
    if (existsSync(file("export-request")))
      writeFileSync(file("export"), JSON.stringify(rows, null, 2));
    writeFileSync(
      file("status"),
      JSON.stringify(
        {
          status,
          league: release.league,
          manifest: scope.manifest,
          ...(diagnostic ? { diagnostic } : {}),
          capabilities: manifest.capabilities,
          knowledge: hash(JSON.stringify(initial)),
          parent: key(),
          revision: selection.pool.revision,
          snapshot: id,
          build: release.build,
          patch: release.patch,
          removed: [...removed],
          source,
          reuse,
          checked,
          origin,
        },
        null,
        2,
      ),
    );
    markActive(selection.pool);
    return {
      ...selection,
      diagnostic,
      accepted,
      bundledEvidence:
        !manifest.sequence &&
        !manifest.blocked &&
        !removed.size &&
        (current.rules ?? id) === starterId,
      locked: !!last || accepted || !!manifest.sequence || manifest.blocked,
      status,
    };
  } finally {
    db.close();
  }
}

function reviewBase(home: string, parent: string, rollback?: string) {
  const db = new DatabaseSync(join(home, "active-knowledge.sqlite"), {
    readOnly: true,
  });
  try {
    const status = JSON.parse(
      readFileSync(join(home, "knowledge-status.json"), "utf8"),
    ) as { snapshot: string };
    const removed = new Set<string>();
    let active: string | undefined;
    for (const record of db
      .prepare("SELECT body,active,id FROM reviews ORDER BY n")
      .all()) {
      if (typeof record.body !== "string" || hash(record.body) !== record.id)
        throw Error("Invalid history");
      const change = review.parse(JSON.parse(record.body));
      if (belongs(change)) active = String(record.active);
      for (const r of change.remove) removed.add(r.id);
    }
    const id = active ?? status.snapshot;
    if (
      hash(
        JSON.stringify([
          ...(manifest.sequence ? [manifest.id] : []),
          release.build,
          id,
          [...removed].sort(),
        ]),
      ) !== parent
    )
      throw Error("Stale parent");
    function read(key: string) {
      const body = db
        .prepare("SELECT body FROM snapshots WHERE id=?")
        .get(key)?.body;
      if (typeof body !== "string" || hash(body) !== key)
        throw Error("Unknown snapshot");
      const data = snapshot.parse(JSON.parse(body));
      if (!belongs(data)) throw Error("Wrong scope");
      return data.rows;
    }
    return {
      rows: read(id),
      target: rollback ? read(rollback) : undefined,
      removed,
    };
  } finally {
    db.close();
  }
}
export function reviewInfo(home: string) {
  const file = (key: string) => join(home, "knowledge-" + key + ".json");
  try {
    const body = readFileSync(file("review"), "utf8"),
      row = review.parse(JSON.parse(body));
    const status = JSON.parse(readFileSync(file("status"), "utf8")) as {
      parent: string;
    };
    if (!belongs(row) || row.parent !== status.parent) return null;
    const digest = hash(body);
    const kind = row.rollback
      ? "rollback"
      : row.replacement
        ? "replacement"
        : row.delta
          ? "delta"
          : "exclusions";
    const base = reviewBase(home, row.parent, row.rollback);
    const missing = new Set<string>();
    const previous = new Map(base.rows.map((x) => [x.id, x]));
    const touched = new Set(row.remove.map((x) => x.id));
    const changes: string[] = [];
    let proposal = base.target ?? [];
    if (kind === "replacement" || kind === "delta") {
      const contents = readFileSync(file(kind), "utf8");
      if (hash(contents) !== row[kind]) return null;
      proposal = facts.parse(JSON.parse(contents));
    }
    for (const x of proposal) {
      const old = previous.get(x.id);
      previous.delete(x.id);
      if (JSON.stringify(old) === JSON.stringify(x)) continue;
      touched.add(x.id);
      const prefix = old ? "Changed · " : "Added · ";
      if (x.kind === "build")
        changes.push(
          prefix +
            x.id +
            " · " +
            x.name +
            " · " +
            x.viability.state +
            (x.viability.state === "nerfed" ? " × " + x.viability.factor : ""),
        );
      else changes.push(prefix + x.kind + " · " + x.id);
    }
    if (kind === "replacement" || kind === "rollback")
      for (const id of previous.keys())
        if (!touched.has(id) && !base.removed.has(id)) {
          missing.add(id);
          changes.push("Missing evidence · " + id);
          touched.add(id);
        }
    const after =
      kind === "delta" || kind === "exclusions"
        ? [...previous.values(), ...proposal]
        : proposal;
    const excluded = new Set([...base.removed, ...row.remove.map((x) => x.id)]);
    const buildNames = new Map(
      after.filter((x) => x.kind === "build").map((x) => [x.id, x.name]),
    );
    for (const result of impactReview(
      base.rows,
      after,
      touched,
      excluded,
      missing,
    )) {
      const name = buildNames.get(result.id);
      changes.push("Affected · " + result.id + (name ? " · " + name : ""));
      changes.push(
        result.status +
          " · " +
          result.path.join(" → ") +
          (result.substitutes.length
            ? " · substitutes: " + result.substitutes.join(", ")
            : ""),
      );
    }
    return {
      changes,
      digest,
      kind,
      source: new URL(row.source).origin,
      checked: row.checked,
      removed: row.remove.map((x) => x.id),
      target: row.rollback ?? row.replacement ?? row.delta ?? "",
      approved:
        existsSync(file("approval")) &&
        readFileSync(file("approval"), "utf8").trim() === digest,
    };
  } catch {
    return null;
  }
}
export function approveReview(home: string, digest: string) {
  const preview = reviewInfo(home);
  if (!preview || preview.approved || digest !== preview.digest)
    throw Error("Stale knowledge review");
  writeFileSync(join(home, "knowledge-approval.json"), digest);
}
