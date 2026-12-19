import { it, expect } from "vitest";
import { parseItem } from "../src/parser";
import { resolvePool, reference, type Tier } from "../src/pools";
import { exchangeLeague } from "../src/prices";
import { preview } from "../src/preview";
import { choices, startTree, expand, type Config } from "../src/simulation";
import { route } from "./item-samples";
function config(text = route.start): Config {
  const item = parseItem(text);
  if (item.status !== "Item") throw Error();
  const view = resolvePool([reference], item, {
    league: exchangeLeague,
    patch: "1.0",
  });
  return {
    view,
    goal: "MovementVelocity",
    floor: 0,
    prices: {
      "Orb of Transmutation": 2,
      "Orb of Augmentation": 3,
      "Preserved Rib": 7,
      "Omen of Abyssal Echoes": 11,
      "Scarlet Hide": 9,
      "Exalted Orb": 1,
    },
    uncertain: [],
    limit: 80,
  };
}
it("keeps hits, partial rolls, misses and truncated probability distinct", () => {
  const c = config(),
    i = c.view.input!;
  i.tiers = [2, 3, 5].map((value, k): Tier => ({
    ...reference.mods[0]!,
    id: "t" + k,
    group: k === 2 ? "other" : c.goal,
    side: k === 2 ? "Suffix" : "Prefix",
    adds: [],
    level: 20 - k,
    weight: { kind: "confirmed", value },
  }));
  i.model = {
    patch: i.patch,
    league: i.league,
    base: i.base,
    category: i.category,
    level: i.level,
    action: "transmute",
    variant: "Base",
    revision: reference.revision,
    source: "fixture",
    complete: true,
    ids: i.tiers.map((t) => t.id),
    selection: "flat",
  };
  c.floor = 20;
  const root = startTree(c),
    r = expand(c, root);
  expect(r.branches.map((b) => [b.result, b.state.mass])).toEqual([
    ["Hit", 0.2],
    ["Partial", 0.3],
    ["Miss", 0.5],
  ]);
  expect(r.branches[0]!.state.stop).toMatch(/target/i);
  expect(r.branches[2]!.state.spent).toBe(2);
  expect(root.installed).toHaveLength(0);
  expect(expand({ ...c, limit: 2 }, root).unexplored).toBeCloseTo(0.5);
  expect(expand(c, root, undefined, () => true).unexplored).toBe(1);
  delete i.model;
  expect(expand(c, root).unknown).toBe(1);
});
it("reserves, fills, then either reveals free or uses one Echo", () => {
  const c = config(route.hit),
    s = startTree(c);
  const reserved = expand(c, s, "reserve").branches[0]!.state;
  const preview = expand({ ...c, limit: 1 }, reserved, "exalt");
  expect(preview.reason).toMatch(/Hidden modifier.*Branch limit/);
  expect(preview.branches[0]?.result).toBe("Unknown");
  expect(reserved.spent).toBe(7);
  const filled = expand(c, reserved, "exalt").branches[0]!.state;
  expect(filled.spent).toBe(8);
  expect(expand(c, filled, "reveal").branches[0]!.state.spent).toBe(8);
  const echo = expand(c, filled, "echo").branches[0]!.state;
  expect(echo.spent).toBe(19);
  expect(expand(c, echo).actions.some((a) => a.id === "echo")).toBe(false);
});
it("charges only committed marks and locks once", () => {
  const c = config(route.hit),
    s = startTree(c);
  const first = expand(c, s, "mark:0:0").branches[0]!.state;
  const two = expand(c, first, "mark:1:0").branches[0]!.state;
  expect(two.spent).toBe(0);
  const done = expand(c, two, "reforge").branches[0]!.state;
  expect(done.spent).toBe(18);
  expect(done.stop).toMatch(/irreversible/i);
  expect(expand(c, done).actions).toHaveLength(0);
});
it("checks surviving groups, charges a miss once and stops repeated states", () => {
  const c = config(route.fast);
  c.goal = "NoSuchGroup";
  const initial = startTree(c);
  const miss = expand(c, initial, "augment").branches[0]!.state;
  expect(structuredClone(miss).original).toEqual([...initial.original, null]);
  expect(miss.spent).toBe(3);
  const annul = expand(c, miss, "annul");
  expect(annul.branches.some((b) => b.state.stop.includes("Repeated"))).toBe(
    true,
  );
  const recovery = annul.branches.find((b) => !b.state.stop)!;
  expect(recovery.state.original).toEqual([null]);
  expect(recovery.state.spent).toBeNull();
  expect(
    expand(c, recovery.state, "augment").branches.every(
      (b) => b.state.installed.filter((t) => t.side === "Prefix").length === 1,
    ),
  ).toBe(true);
  expect(expand(c, miss, "augment").branches).toEqual([]);
  expect(expand(c, miss, "stop").branches[0]!.state.spent).toBe(3);
});
it("does not charge for unused commitments or allow blocked targets", () => {
  const c = config(route.hit),
    s = startTree(c);
  const m = expand(c, s, "mark:1:0").branches[0]!.state;
  expect(expand(c, m, "mark:1:0").branches).toEqual([]);
  expect(expand(c, m, "stop").branches[0]!.state.spent).toBe(0);
  expect(
    expand({ ...c, prices: {} }, m, "reforge").branches[0]!.state.spent,
  ).toBeNull();
  expect(
    expand(c, { ...s, visited: Array<string>(9).fill("x") }, "reserve")
      .branches[0]!.state.stop,
  ).toMatch(/Depth/);
});
import { discover } from "../src/routes";
it("finds a conditional recovery without recipes or odds and respects caps", () => {
  const c = config(route.pair);
  c.floor = 99;
  const t = c.view.input!.tiers.find(
    (t) => t.group === c.goal && t.level <= 70,
  )!;
  c.floor = t.level;
  c.prices["Orb of Annulment"] = 2;
  const s = startTree(c);
  s.installed = s.installed.map((x) =>
    x.group === c.goal ? { ...x, level: 0 } : x,
  );
  const result = discover(c, s, 5);
  expect(
    result.paths.some(
      (p) => p.first === "annul" && p.cost === 5 && p.steps.length === 2,
    ),
  ).toBe(true);
  expect(
    discover(c, s, 4).paths.every((p) => p.cost === null && p.uncertain),
  ).toBe(true);
  expect(discover(c, s, null).paths).toHaveLength(0);
  expect(discover(c, s, 10, () => true).reason).toMatch(/limit|ancel/);
  expect(discover(c, { ...s, stop: "irreversible" }, 10).paths).toHaveLength(0);
  expect(discover(c, { ...s, installed: [t] }, 10).reason).toMatch(/reached/);
});
it("compares eligible grades, distinguishes unknown prices and stops on unverified scope", () => {
  const c = config();
  c.prices["Greater Orb of Transmutation"] = 1;
  expect(discover(c, startTree(c), 3).paths[0]?.cost).toBe(1);
  expect(
    discover({ ...c, prices: {} }, startTree(c), 3).paths[0]?.cost,
  ).toBeNull();
  expect(discover(c, startTree(c), 0).paths).toHaveLength(0);
});
it("retains the lower bound on spend through an unpriced action", () => {
  const c = config();
  const s = {
    ...startTree(c),
    spent: null,
    used: ["Orb of Augmentation", "Missing"],
  };
  expect(discover(c, s, 3).paths).toEqual([]);
  expect(discover(c, s, 4).paths.some((p) => p.first === "transmute")).toBe(
    false,
  );
  expect(
    discover(c, s, 5).paths.find((p) => p.first === "transmute")?.uncertain,
  ).toBe(true);
});
import { rapidQuiver } from "./item-samples";
it("separates the quiver equipment hint from its two strong rolls", () => {
  const item = parseItem(rapidQuiver);
  if (item.status !== "Item") throw Error();
  expect(item.mods.map((m) => m.tier)).toEqual([null, 2, 1]);
});
it("compares deterministic life against Regal on Magic boots", () => {
  const c = config(route.pair);
  c.goal = "IncreasedLife";
  c.prices["Essence of the Body"] = 2;
  const root = startTree(c);
  const path = discover(c, root, 3).paths.find(
    (p) => p.first === "essence:Essence of the Body",
  );
  expect(path?.cost).toBe(2);
  const hit = expand(c, root, path!.first).branches[0]!;
  expect(hit.state.mass).toBe(1);
  expect(hit.state.rarity).toBe("Rare");
  expect(hit.label).toContain("80–99");
  expect(hit.state.stop).toMatch(/scan/i);
  expect(
    discover({ ...c, floor: 70 }, root, 3).paths.some((p) =>
      p.first.startsWith("essence:"),
    ),
  ).toBe(false);
});
import { quickCheck } from "../src/nextCraft";
import { techniques } from "../src/techniques";
it("compares affordable fresh upgrades and leaves conflicts and sales alone", () => {
  const c = config(route.pair),
    item = parseItem(route.pair);
  if (item.status !== "Item") throw Error();
  const advice = techniques(item, c.view, {
    costs: { "Essence of the Body": 2, "Regal Orb": 1 },
    stale: false,
    staleCosts: [],
    quotes: [],
  });
  const context = {
    sale: 4,
    trade: 10,
    budget: 3,
    signals: [],
    block: "",
    scanId: 1,
  };
  const value = {
    advice,
    decision: { verdict: "Manual Review" as const, reason: "test" },
    estimate: null,
    next: context,
  };
  expect(quickCheck(item, c.view, value)).toMatch(/Essence of the Body.*10/);
  expect(
    quickCheck(item, c.view, { ...value, next: { ...context, budget: 1 } }),
  ).toContain("Regal Orb");
  expect(
    quickCheck(item, c.view, {
      ...value,
      next: { ...context, block: "pending" },
    }),
  ).toBeUndefined();
  expect(
    quickCheck(item, c.view, { ...value, next: { ...context, sale: 20 } }),
  ).toBeUndefined();
  expect(
    quickCheck(item, c.view, { ...value, next: { ...context, budget: 0 } }),
  ).toBeUndefined();
});
it("does not offer another life essence on a Magic item with life", () => {
  const c = config(route.pair);
  c.view.input!.installed[0] = c.view.input!.tiers.find(
    (t) => t.group === "IncreasedLife",
  )!;
  expect(
    expand(c, startTree(c)).actions.some((a) =>
      a.name.includes("Essence of the Body"),
    ),
  ).toBe(false);
});

it("excludes retired inputs from previews, branches and omens", () => {
  const c = config(route.hit);
  const state = { ...startTree(c), hidden: "Suffix" as const };
  expect(choices(c, state).some((a) => a.id === "echo")).toBe(true);
  c.view = {
    ...c.view,
    unavailable: ["Omen of Abyssal Echoes", "Divine Orb", "Orb of Annulment"],
  };
  expect(choices(c, state).some((a) => a.id === "echo")).toBe(false);
  for (const step of ["annul", "divine"] as const)
    expect(preview(c.view, step).reason).toMatch(/unavailable/);
});
