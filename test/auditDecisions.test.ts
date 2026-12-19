import { it, expect } from "vitest";
import {
  compareRelease,
  valueMarket,
  type Observation,
} from "../packages/adapters/capabilities";
import { projectSales } from "../src/decisions";
import { equipmentValue } from "../src/economics";
import {
  seed,
  impactReview,
  impactedFacts,
  resolveKnowledge,
} from "../src/knowledge";
import { catalogue } from "../src/definitions";
import { names } from "../src/exchangeCatalogue";
import { reference } from "../src/pools";
import { hash } from "../src/knowledgeStore";
import { release } from "../src/gameContext";
import { buildSamples } from "./buildSamples";
const now = 4000000;
const scope = { league: "L", patch: "P", unit: "coin" };
const sale: Observation = {
  id: "receipt",
  kind: "sale",
  unit: "coin",
  value: 40,
  source: "manual",
  at: now - 5,
};
const estimate: Observation = { ...sale, id: "estimate", kind: "estimate" };
const ask: Observation = { ...sale, id: "listing", kind: "ask", value: 500 };
it.each(["gross", "net"] as const)(
  "checks equivalent evidence before %s policy",
  (policy) => {
    for (const value of [40, 36]) {
      const items = [
        {
          type: "Sale" as const,
          converted: 40,
          original: 40,
          currency: "coin",
          at: now,
        },
        {
          type: "As-is" as const,
          converted: value,
          original: value,
          currency: "coin",
          at: now,
        },
        {
          type: "Listing" as const,
          converted: 500,
          original: 500,
          currency: "coin",
          at: now,
        },
      ];
      const studio = equipmentValue(
        {
          items: projectSales(items, policy, 0.1),
          scope,
          compatible: true,
          rates: [],
          quotes: [],
          values: {},
          costs: {},
          feed: null,
          exchange: null,
        },
        now,
      );
      const sdk = valueMarket(
        [sale, { ...estimate, value }, ask],
        "coin",
        now,
        policy,
        0.1,
      );
      for (const x of [studio, sdk]) {
        expect(x.reason).toBe(value === 40 ? "" : "Conflicting sale evidence");
        expect(x.confidence).toBe(value === 40 ? "Supported" : "Low");
        if (value === 40) expect(x.amount).toBe(policy === "gross" ? 40 : 36);
        expect(x.asks).toEqual([500]);
      }
      expect(studio.amount).toBe(sdk.amount);
      expect(
        projectSales(projectSales(items, policy, 0.1), policy, 0.1),
      ).toEqual(projectSales(items, policy, 0.1));
      expect(items[0]!.converted).toBe(40);
    }
  },
);
it("corrects estimates before comparing and rejects missing exchange evidence", () => {
  const old = { ...estimate, value: 36 };
  const binding = { league: "L", patch: "P", manifest: "r", revision: "v" };
  const rate = {
    scope: binding,
    units: ["other", "coin"],
    snapshot: {
      ...binding,
      at: now,
      expiresAt: now + 60,
      source: "fixture",
      pairs: [["other", "coin", 100, 200] as [string, string, number, number]],
    },
  };
  expect(
    valueMarket(
      [sale, { ...estimate, value: 20, unit: "other" }],
      "coin",
      now,
      "net",
      0.1,
      rate,
    ).amount,
  ).toBe(36);
  expect(
    valueMarket(
      [sale, old, { ...estimate, id: "fix", at: now, corrects: old.id }],
      "coin",
      now,
      "net",
      0.1,
    ).amount,
  ).toBe(36);
  expect(
    valueMarket([sale, { ...old, at: 0 }], "coin", now, "net", 0.1).amount,
  ).toBe(36);
  expect(
    valueMarket([sale, { ...estimate, unit: "other" }], "coin", now, "net", 0.1)
      .reason,
  ).toBe("Unreliable sale conversion");
});
it("previews the seeded group loss before both builds disappear", () => {
  const rows = [...seed(catalogue, reference, names), ...buildSamples()];
  const removed = new Set(
    rows
      .filter(
        (r) =>
          r.kind === "modifier" &&
          [r.tier?.group, r.definition?.group].includes("IncreasedLife"),
      )
      .map((r) => r.id),
  );
  expect(removed.size).toBe(9);
  const preview = (confirmed: string[]) => {
    const body = JSON.stringify(rows.filter((x) => !removed.has(x.id)));
    const manifest = JSON.stringify({
      ...release,
      sequence: 1,
      capabilities: ["builds"],
      knowledge: hash(body),
      format: "catalogue-v1",
      source: "https://example.org/audit",
      permission: "private-local",
      verified: true,
      checked: "2026-01-01",
    });
    return compareRelease(
      JSON.stringify(rows),
      manifest,
      body,
      { sequence: 0, id: "bundled" },
      confirmed,
    ).impact.filter((x) => x.id.startsWith("build:"));
  };
  expect(preview([]).map((x) => x.status)).toEqual([
    "unresolved",
    "unresolved",
  ]);
  expect(preview([...removed]).map((x) => x.status)).toEqual([
    "disabled",
    "disabled",
  ]);
  const resolve = (ids: Set<string>) =>
    resolveKnowledge(rows, ids, reference, "fixture").builds.map(
      (x) => x.build.id,
    );
  const before = resolve(new Set());
  expect(before).toHaveLength(2);
  const partial = new Set([...removed].slice(0, 1));
  const predict = (ids: Set<string>) =>
    impactReview(rows, rows, ids, ids, new Set()).filter((x) =>
      before.includes(x.id),
    );
  for (const ids of [partial, removed]) {
    const resolved = resolve(ids);
    const changes = predict(ids);
    expect(changes).toHaveLength(2);
    for (const x of changes) {
      expect(x.path).toContain("archetype:runner");
      expect(x.status).toBe(resolved.includes(x.id) ? "affected" : "disabled");
    }
  }
  expect(
    impactReview(
      rows,
      rows.filter((x) => !removed.has(x.id)),
      removed,
      new Set(),
      removed,
    ).find((x) => x.id === before[0])?.status,
  ).toBe("unresolved");
  expect(resolve(removed)).toEqual([]);
  expect(impactedFacts(rows, removed)).toEqual(
    expect.arrayContaining(["archetype:runner", ...before]),
  );
  const archetype = rows.find((x) => x.kind === "archetype")!;
  const life = archetype.slots
    .flatMap((s) => s.preferences.flatMap((p) => p.all))
    .find((x) => x.group === "IncreasedLife")!;
  life.alternatives = ["IncreasedMana"];
  expect(resolve(removed)).toEqual(before);
  expect(preview([...removed]).map((x) => x.substitutes)).toEqual([
    ["IncreasedMana"],
    ["IncreasedMana"],
  ]);
  expect(predict(removed).map((x) => x.substitutes)).toEqual([
    ["IncreasedMana"],
    ["IncreasedMana"],
  ]);
});
