import { it, expect } from "vitest";
import { parseItem } from "../src/parser";
import { reference, resolvePool, type Tier } from "../src/pools";
import { actionPool, chance, type RollModel } from "../src/actionPools";
import { exchangeLeague } from "../src/prices";
import { route, sandals } from "./item-samples";
const scope = { patch: "1.0", league: exchangeLeague };
function pool(text: string, book = reference) {
  const item = parseItem(text);
  if (item.status !== "Item") throw Error("bad fixture");
  return resolvePool([book], item, scope);
}
it("validates current slots before granting Rare capacity", () => {
  const p = pool(sandals);
  expect(actionPool(p, "augment").reason).toMatch(/full/i);
  const regal = actionPool(p, "regal");
  expect(regal.open).toEqual({ Prefix: 2, Suffix: 2 });
  expect(regal.rows.some((x) => x.group === "IncreasedLife")).toBe(true);
  expect(
    regal.excluded.some(
      (x) =>
        x.tier.group === "MovementVelocity" && x.reason.includes("Occupied"),
    ),
  ).toBe(true);
  expect(
    actionPool(pool(route.fast), "augment").rows.every(
      (t) => t.side === "Suffix",
    ),
  ).toBe(true);
  expect(actionPool(pool(route.start), "regal").rows).toEqual([]);
  expect(actionPool(pool(sandals + "\nMirrored"), "regal").rows).toEqual([]);
});
it("separates item floor from unresolved modifier type exceptions", () => {
  const p = pool(route.start);
  expect(
    actionPool(pool(route.start.replace("70", "69")), "transmute", "Perfect")
      .reason,
  ).toContain("70");
  const a = actionPool(p, "transmute", "Perfect");
  expect(a.rows.every((t) => t.level === 70)).toBe(true);
  expect(a.uncertain.length).toBeGreaterThan(0);
  expect(actionPool(pool(sandals), "regal", "Perfect").floor).toBe(50);
  expect(actionPool(pool(route.fast), "augment", "Greater").floor).toBe(44);
});
const mods: Tier[] = [2, 3, 5].map((value, i) => ({
  ...reference.mods[0]!,
  id: "id" + i,
  group: i === 2 ? "other" : "goal",
  side: i === 2 ? "Suffix" : "Prefix",
  bounds: [[80, 99]],
  weight: { kind: "confirmed", value },
}));
const sample = actionPool(
  pool(route.start, { ...reference, mods }),
  "transmute",
);
const model: RollModel = {
  ...scope,
  revision: reference.revision,
  action: "transmute",
  variant: "Base",
  source: "hand calculation",
  complete: true,
  ids: mods.map((t) => t.id),
  selection: "flat",
  base: "Rough Greaves",
  category: "Boots",
  level: 70,
};
it("sums complete flat weights, propagates estimate quality and respects side selection", () => {
  expect(chance(sample, "goal", model)).toMatchObject({
    value: 0.5,
    kind: "Verified",
  });
  expect(
    chance(sample, "goal", { ...model, selection: "side", prefix: 0.4 }).value,
  ).toBeCloseTo(0.4);
  expect(
    chance(
      sample,
      "goal",
      { ...model, selection: "side", prefix: 0.4 },
      undefined,
      "id0",
    ).value,
  ).toBeCloseTo(0.16);
  const estimated = actionPool(
    pool(route.start, {
      ...reference,
      mods: mods.map((m, i) =>
        i === 2
          ? {
              ...m,
              weight: {
                kind: "estimated",
                value: 5,
                interval: [4, 6],
                samples: 200,
                method: "sample",
              },
            }
          : m,
      ),
    }),
    "transmute",
  );
  expect(chance(estimated, "goal", model)).toMatchObject({
    value: 0.5,
    kind: "Estimated",
  });
});
it("withholds partial, mismatched and missing evidence, including interior roll thresholds", () => {
  for (const overrides of [
    { complete: false },
    { ids: ["id0"] },
    { patch: "9" },
    { league: "Standard" },
    { base: "Other" },
    { level: 69 },
    { revision: "2" },
    { selection: "side" as const },
    { action: "regal" as const },
  ]) {
    expect(chance(sample, "goal", { ...model, ...overrides }).value).toBeNull();
  }
  expect(chance(sample, "goal").value).toBeNull();
  expect(chance(sample, "goal", model, 90).value).toBeNull();
  expect(chance(sample, "goal", model, 80).value).toBe(0.5);
  expect(chance(sample, "goal", model, 100).value).toBe(0);
});

it("binds a supplied model to an exact checked pool and guards extreme ratios", () => {
  const item = parseItem(route.start);
  if (item.status !== "Item") throw Error("fixture");
  const run = (tiers: Tier[], m = model) =>
    actionPool(
      resolvePool([{ ...reference, mods: tiers }], item, scope, false, m),
      "transmute",
    );
  expect(chance(run(mods), "goal").value).toBe(0.5);
  const two = mods.slice(0, 2);
  expect(chance(run(two, { ...model, ids: ["id0", "id1"] }), "goal").kind).toBe(
    "Guaranteed",
  );
  const huge = mods.map((t, i) =>
    i === 0 ? { ...t, weight: { kind: "confirmed" as const, value: 1e20 } } : t,
  );
  expect(chance(run(huge), "goal").kind).toBe("Unknown");
  for (const weight of [
    { kind: "unknown" as const },
    { kind: "confirmed" as const, value: NaN },
    { kind: "confirmed" as const, value: -1 },
  ]) {
    expect(
      chance(run([{ ...mods[0]!, weight }, ...mods.slice(1)]), "goal").value,
    ).toBeNull();
  }
  expect(chance({ ...sample, preview: true }, "goal", model).value).toBeNull();
  const sum = mods.reduce(
    (n, t) => n + chance(sample, t.group, model, undefined, t.id).value!,
    0,
  );
  expect(sum).toBeCloseTo(1);
});
it("records tag exclusions and uses stable fallback IDs", () => {
  const denied: Tier = {
    ...mods[0]!,
    rules: [
      ["boots", false],
      ["boots", true],
    ],
  };
  const p = pool(route.start, { ...reference, mods: [denied] });
  expect(p.input?.denied[0]?.reason).toContain("boots");
  expect(p.input?.tiers).toEqual([]);
  expect(reference.mods.find((t) => t.name === "of Convalescence")?.id).toBe(
    "LifeRegeneration7",
  );
  expect(reference.mods.find((t) => t.name === "of the Volcano")?.id).toBe(
    "FireResist6",
  );
});
it("checks explicit affixes against other tags regardless of input order", () => {
  const pair = parseItem(route.pair);
  if (pair.status !== "Item") throw Error("fixture");
  const book = {
    ...reference,
    mods: reference.mods.map((t): Tier =>
      t.name === "Cheetah's"
        ? { ...t, rules: [["active", true]] }
        : t.name === "of the Volcano"
          ? { ...t, adds: ["active"] }
          : t,
    ),
  };
  for (const lines of [pair.mods, [...pair.mods].reverse()]) {
    expect(
      actionPool(resolvePool([book], { ...pair, mods: lines }, scope), "regal")
        .open,
    ).toEqual({ Prefix: 2, Suffix: 2 });
  }
});
