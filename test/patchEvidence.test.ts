import { it, expect, vi } from "vitest";
import {
  patchSession,
  localPatchSource,
  type PatchRequest,
} from "../packages/adapters/capabilities";
import { facts, resolveKnowledge, seed, withClasses } from "../src/knowledge";
import { catalogue } from "../src/definitions";
import { names } from "../src/exchangeCatalogue";
import { reference } from "../src/pools";
import { release } from "../src/gameContext";
import { buildSamples } from "./buildSamples";

const rows = [
  ...withClasses(seed(catalogue, reference, names)),
  ...buildSamples(),
];
const modifier = rows.find(
  (x) => x.kind === "modifier" && x.tier?.group === "IncreasedLife",
)!;
const action = rows.find((x) => x.kind === "action")!;
const original = {
  kind: "modifier",
  id: modifier.id,
  revision: 1,
  changes: { label: "Early life" },
};
const corrected = { ...original, revision: 2, changes: { label: "New life" } };
const cost = {
  kind: "action",
  id: action.id,
  revision: 1,
  changes: { name: "New action" },
};
const build = {
  kind: "build",
  id: "build:echo",
  revision: 1,
  changes: { popularity: 0.1 },
};
const source = "https://example.org/patch";
const request: PatchRequest = {
  activeExport: JSON.stringify(rows),
  scope: release,
  source,
  earliest: "2026-01-01",
  capabilities: ["builds", "crafting"],
  prior: { sequence: 0, id: "bundled" },
};
const input = {
  scope: release,
  source,
  checked: "2026-01-01",
  confidence: "verified",
  permission: "private-local",
  records: [original, cost, build],
};
const run = (data: unknown) =>
  patchSession(localPatchSource(JSON.stringify(data))).refresh(request);

const mana = catalogue.mods.find((m) => m.name === "Chalybeous")!;
const added = {
  kind: "modifier",
  create: true,
  id: "mod:mana",
  revision: 1,
  changes: {
    requires: ["class:Boots"],
    definition: mana,
    tier: {
      id: "IncreasedMana9",
      name: mana.name,
      group: mana.group,
      side: mana.side,
      level: 60,
      tags: mana.tags,
      adds: [],
      rules: [["boots", true]],
      lines: ["+(105-124) to maximum Mana"],
      bounds: [[105, 124]],
      weight: { kind: "unknown" },
    },
  },
};
const stage = (...records: unknown[]) =>
  patchSession(localPatchSource(JSON.stringify({ ...input, records }))).refresh(
    {
      ...request,
      activeExport: JSON.stringify(
        rows.filter(
          (r) => r.kind !== "modifier" || r.definition?.group !== mana.group,
        ),
      ),
    },
  );
it("stages a missing boots group and retains the corrected estimate and provenance", async () => {
  const correction = {
    ...added,
    revision: 2,
    changes: {
      ...added.changes,
      tier: {
        ...added.changes.tier,
        weight: {
          kind: "estimated",
          value: 2,
          samples: 10,
          interval: [1, 3],
          method: "fixture",
        },
      },
    },
  };
  const result = await stage(correction, added, correction);
  expect(result).toEqual(await stage(correction));
  if (result.status !== "review") throw Error(result.reason);
  expect(result.review.added).toContain(added.id);
  const staged = facts.parse(JSON.parse(result.body));
  expect(() =>
    resolveKnowledge(
      staged,
      new Set(),
      reference,
      "candidate",
      undefined,
      [],
      "catalogue-v1",
      { ...release, league: "other" },
    ),
  ).toThrow(/Stale tier/);
  const last = staged.at(-1);
  expect(last?.kind === "modifier" && last.tier).toMatchObject({
    weight: correction.changes.tier.weight,
    provenance: {
      source,
      revision: 2,
      permission: input.permission,
      checked: input.checked,
      scope: release,
    },
  });
  expect((await run({ ...input, records: [added] })).status).toBe(
    "quarantined",
  );
});
it("links tiers to existing boots definitions and keeps zero distinct from unknown", async () => {
  const tier = added.changes.tier;
  const attach = {
    ...added,
    id: "tier:" + tier.id,
    changes: {
      requires: ["class:Boots", "mod:IncreasedMana:Chalybeous"],
      tier,
    },
  };
  const chill = {
    ...added,
    id: "tier:ReducedChillDuration4",
    changes: {
      requires: ["class:Boots", "mod:ReducedChillDuration:of Dissipation"],
      tier: {
        ...tier,
        id: "ReducedChillDuration4",
        side: "Suffix",
        level: 63,
        name: "of Dissipation",
        group: "ReducedChillDuration",
        tags: ["elemental", "cold", "ailment"],
        bounds: [[51, 55]],
        lines: ["(51-55)% reduced Chill Duration on you"],
        weight: { kind: "confirmed", value: 0 },
      },
    },
  };
  const result = await run({ ...input, records: [chill, attach] });
  if (result.status !== "review") throw Error(result.reason);
  expect(result).toEqual(await run({ ...input, records: [attach, chill] }));
  const active = resolveKnowledge(
    facts.parse(JSON.parse(result.body)),
    new Set(),
    reference,
    "candidate",
  );
  expect(active.pool.mods.slice(-2).map((t) => t.weight)).toEqual([
    { kind: "unknown" },
    { kind: "confirmed", value: 0 },
  ]);
});
it("quarantines missing dependencies, inconsistent bounds and reassigned tier IDs", async () => {
  for (const changes of [
    { requires: [] },
    { tier: { ...added.changes.tier, rules: [["missing", true]] } },
    { tier: { ...added.changes.tier, bounds: [[105, 125]] } },
    { tier: { ...added.changes.tier, id: "other" } },
  ]) {
    expect(
      (
        await stage(added, {
          ...added,
          revision: 2,
          changes: { ...added.changes, ...changes },
        })
      ).status,
    ).toBe("quarantined");
  }
});
it("previews league losses even when every record kind is present", async () => {
  const scope = { ...release, league: "Other" };
  const session = patchSession(
    localPatchSource(JSON.stringify({ ...input, scope })),
  );
  const candidate = await session.refresh({ ...request, scope });
  session.close();
  if (candidate.status !== "review") throw Error(candidate.reason);
  expect(candidate.coverageGaps).toEqual([]);
  expect(candidate.review.builds).toEqual({
    before: ["build:echo", "build:plain"],
    after: [],
  });
  for (const id of candidate.review.builds.before) {
    const impact = candidate.review.impact.find((x) => x.id === id);
    expect(impact?.status).toBe("disabled");
    expect(impact?.blockers).toContain("archetype:runner");
    if (id === "build:echo")
      expect(impact?.blockers).toContain("interaction:echo");
  }
  expect(release.league).not.toBe(scope.league);
});
it("prepares a reproducible review without publishing or mutating the source", async () => {
  const candidate = await run(input);
  if (candidate.status !== "review") throw Error(candidate.reason);
  expect(candidate.review.changed.sort()).toEqual(
    [modifier.id, action.id, build.id].sort(),
  );
  expect(candidate.review.affected).toContain("archetype:runner");
  expect(candidate.coverageGaps).toEqual([]);
  expect(JSON.parse(candidate.manifest)).toMatchObject({
    source,
    checked: input.checked,
    permission: input.permission,
  });
  const updated = await run({
    ...input,
    records: [corrected, ...input.records, corrected],
  });
  expect(updated).toEqual(
    await run({ ...input, records: [build, cost, corrected] }),
  );
  if (updated.status !== "review") throw Error(updated.reason);
  expect(updated.body).toContain("New life");
  expect(updated.review.digest).not.toEqual(candidate.review.digest);
  expect(await run({ ...input, records: [build] })).toMatchObject({
    coverageGaps: ["modifier", "action"],
  });
  expect(JSON.stringify(rows)).toBe(request.activeExport);
});
it("checks the candidate as a complete package without borrowing bundled classes", async () => {
  const session = patchSession(localPatchSource(JSON.stringify(input)));
  const result = await session.refresh({
    ...request,
    activeExport: JSON.stringify(rows.filter((x) => x.kind !== "class")),
  });
  if (result.status !== "quarantined")
    throw Error("Incomplete package accepted");
  expect(result.reason).toMatch(/class/i);
  session.close();
});
it.each([
  { records: [original, { ...corrected, revision: 1 }] },
  {
    records: [
      { ...cost, changes: { effects: [{ op: "unrecognized", value: 1 }] } },
    ],
  },
  { scope: { ...release, league: "other" } },
  { source: "https://other.example.org" },
  {
    records: [
      {
        ...original,
        changes: {
          tier:
            modifier.kind === "modifier"
              ? { ...modifier.tier, id: "different" }
              : null,
        },
      },
    ],
  },
  { checked: "2025-01-01" },
  { confidence: "unverified" },
  { permission: "none" },
])("quarantines unsupported or conflicting input %j", async (change) => {
  expect(await run({ ...input, ...change })).toMatchObject({
    status: "quarantined",
  });
});
it("requires refresh and discards late results even from an uncooperative substitute", async () => {
  const bytes = JSON.stringify(input);
  let resolve!: (value: string) => void;
  const promise = new Promise<string>((done) => {
    resolve = done;
  });
  const read = vi
    .fn(() => Promise.resolve(bytes))
    .mockImplementationOnce(() => promise);
  const close = vi.fn();
  const session = patchSession({ read, close });
  expect(read).not.toHaveBeenCalled();
  const old = session.refresh(request);
  expect(await session.refresh(request)).toEqual(await run(input));
  expect(await old).toMatchObject({ status: "cancelled" });
  resolve("invalid");
  read.mockRejectedValueOnce(Error("Access denied"));
  expect(await session.refresh(request)).toMatchObject({
    status: "quarantined",
    reason: "Access denied",
  });
  const pending = session.refresh(request);
  session.cancel();
  expect(await pending).toMatchObject({ status: "cancelled" });
  const final = session.refresh(request);
  session.close();
  session.close();
  expect(await final).toMatchObject({ status: "cancelled" });
  expect(await session.refresh(request)).toMatchObject({ status: "cancelled" });
  expect(close).toHaveBeenCalledTimes(1);
  expect(read).toHaveBeenCalledTimes(5);
});
