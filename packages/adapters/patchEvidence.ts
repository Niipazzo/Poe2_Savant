import type {
  PatchReader,
  PatchRequest,
  PatchResult,
  compareRelease,
} from "./capabilities";
import { createHash } from "node:crypto";
import { z } from "zod";
import { identity, facts, resolveKnowledge } from "../../src/knowledge";
import { reference } from "../../src/pools";

export function localReader(bytes: string): PatchReader {
  let closed = false;
  return {
    read(signal) {
      signal.throwIfAborted();
      if (closed) throw Error("Closed patch source");
      return Promise.resolve(bytes);
    },
    close() {
      closed = true;
    },
  };
}
const text = z.string().trim().min(1);
const kinds = ["modifier", "action", "build"] as const;
const record = z.strictObject({
  create: z.literal(true).optional(),
  id: text,
  kind: z.enum(kinds),
  revision: z.int().positive(),
  changes: z
    .record(text, z.unknown())
    .refine(
      (fields) =>
        Object.keys(fields).length > 0 &&
        !Object.hasOwn(fields, "id") &&
        !Object.hasOwn(fields, "kind"),
    ),
});
const evidence = z.strictObject({
  scope: z.strictObject({
    league: text,
    patch: text,
    build: text,
    version: text,
  }),
  checked: z.iso.date(),
  source: z.url({ protocol: /^https$/ }),
  permission: z.literal("private-local"),
  confidence: z.literal("verified"),
  records: z.array(record).nonempty(),
});

// Each revision is a complete replacement for that source's edits to one baseline row.
export function prepareCandidate(
  bytes: string,
  request: PatchRequest,
  compare: typeof compareRelease,
): PatchResult {
  const data = evidence.parse(JSON.parse(bytes));
  const { scope, source, permission, checked } = data;
  if (
    source !== request.source ||
    scope.build !== request.scope.build ||
    scope.version !== request.scope.version ||
    scope.league !== request.scope.league ||
    scope.patch !== request.scope.patch
  )
    throw Error("Unexpected patch scope or source");
  if (
    checked < z.iso.date().parse(request.earliest) ||
    checked > new Date().toISOString().slice(0, 10)
  )
    throw Error("Patch evidence outside review window");
  const baseline = facts.nonempty().parse(JSON.parse(request.activeExport));
  const index = new Map(baseline.map((row) => [row.id, row]));
  const identities = new Map<string, string>();
  const seen = new Map<string, string>();
  const latest = new Map<string, z.infer<typeof record>>();
  for (const edit of data.records) {
    const original = index.get(edit.id);
    if (
      edit.create
        ? original ||
          edit.kind !== "modifier" ||
          request.prior.removed?.includes(edit.id)
        : original?.kind !== edit.kind
    )
      throw Error("Unknown patch identity " + edit.id);
    const row = facts.parse([
      {
        id: edit.id,
        kind: edit.kind,
        ...original,
        ...edit.changes,
        ...(edit.kind === "build"
          ? {
              league: scope.league,
              patch: scope.patch,
              gameBuild: scope.build,
              evidence: { verified: true, checked, source },
            }
          : {}),
      },
    ])[0]!;
    if (
      row.kind === "modifier" &&
      (edit.create || Object.hasOwn(edit.changes, "tier"))
    ) {
      const { tier } = row;
      if (!tier) throw Error("Missing tier");
      tier.provenance = {
        scope,
        source,
        permission,
        checked,
        revision: edit.revision,
      };
    }
    if (
      original?.kind === "modifier" &&
      original.tier?.provenance &&
      !Object.hasOwn(edit.changes, "tier") &&
      (Object.hasOwn(edit.changes, "requires") ||
        Object.hasOwn(edit.changes, "definition"))
    )
      throw Error("Resupply reviewed tier for dependency changes");
    const token = JSON.stringify(identity(row));
    const known = original
      ? JSON.stringify(identity(original))
      : identities.get(edit.id);
    identities.set(edit.id, token);
    if (known && token !== known) throw Error("Reassigned identity " + edit.id);
    const key = JSON.stringify([edit.id, edit.revision]);
    const normalized = JSON.stringify(row);
    if (seen.has(key) && seen.get(key) !== normalized)
      throw Error("Conflicting revision " + key);
    seen.set(key, normalized);
    if ((latest.get(edit.id)?.revision ?? 0) < edit.revision)
      latest.set(edit.id, edit);
  }
  const additions = [...latest.values()]
    .filter((e) => e.create)
    .map((e) => e.id)
    .sort();
  const rows = [...baseline.map((r) => r.id), ...additions].map((id) => {
    const row = index.get(id);
    const edit = latest.get(id);
    return edit
      ? facts.parse([
          JSON.parse(seen.get(JSON.stringify([id, edit.revision]))!),
        ])[0]!
      : row!;
  });
  resolveKnowledge(
    rows,
    new Set(),
    reference,
    "candidate",
    undefined,
    [],
    "catalogue-v1",
    scope,
  );
  const body = JSON.stringify(rows);
  const manifest = JSON.stringify({
    ...scope,
    source,
    permission,
    checked,
    verified: true,
    format: "catalogue-v1",
    sequence: request.prior.sequence + 1,
    capabilities: request.capabilities,
    knowledge: createHash("sha256").update(body).digest("hex"),
  });
  const review = compare(request.activeExport, manifest, body, request.prior);
  const revisions = rows.flatMap((row) => {
    const edit = latest.get(row.id);
    return edit ? [{ id: row.id, revision: edit.revision }] : [];
  });
  return {
    status: "review",
    manifest,
    body,
    review,
    revisions,
    coverageGaps: kinds.filter(
      (kind) => !data.records.some((x) => x.kind === kind),
    ),
  };
}
