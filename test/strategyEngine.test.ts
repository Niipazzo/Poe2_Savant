import { it, expect } from "vitest";
import { catalogue } from "../src/definitions";
import { reference, resolvePool } from "../src/pools";
import { names } from "../src/exchangeCatalogue";
import { facts, seed, resolveKnowledge } from "../src/knowledge";
import { release, resolveContext } from "../src/gameContext";
import { guide } from "../src/strategies";
import { guidanceActions } from "../src/actionPools";
import { analyse } from "../src/catalogue";
import { parseItem } from "../src/parser";
import { techniques } from "../src/techniques";
import { matchRecipes } from "../src/recipes";
import { rankNext } from "../src/nextCraft";
import { route, sandals } from "./item-samples";
const initial = seed(catalogue, reference, names);
const context = {
  scanId: 1,
  trade: 100,
  budget: 100,
  sale: 1,
  signals: [],
  block: "",
};
function scan(rows = initial, removed: string[] = [], text = route.pair) {
  const active = resolveKnowledge(
    facts.parse(rows),
    new Set(removed),
    reference,
    "test",
  );
  const item = parseItem(text);
  if (item.status !== "Item") throw Error("fixture");
  const view = {
    ...resolvePool([active.pool], item, release),
    recipes: active.recipes,
    actions: active.actions,
    unavailable: [...active.blocked],
  };
  const scope = {
    ...resolveContext(release, release, active.pool.revision, item),
    legalActions: guidanceActions(view),
  };
  const result = guide(
    item,
    analyse(item, active.book),
    scope,
    false,
    active.strategy,
  );
  const advice = techniques(item, view, {
    costs: Object.fromEntries(
      [...active.currencies.values()].map((n) => [n, 2]),
    ),
    quotes: [],
    staleCosts: [],
    stale: false,
  });
  return { result, view, advice, matches: matchRecipes(view, advice) };
}
it("uses goal and recipe thresholds independently of labels", () => {
  const rows = structuredClone(initial);
  const strategy = rows.find((r) => r.kind === "strategy")!;
  const recipe = rows.find(
    (r) => r.kind === "recipe" && r.id === "recipe:S-REGAL-SIDE",
  );
  if (recipe?.kind !== "recipe") throw Error();
  const before = scan();
  expect(before.result.next).toBeTruthy();
  const branches = (s: ReturnType<typeof scan>) =>
    s.matches.find((m) => m.id === "S-REGAL-SIDE")?.options.length;
  expect(branches(before)).toBeGreaterThanOrEqual(2);
  strategy.name = recipe.title = "Different display";
  const action = rows.find((r) => r.id === "action:regal");
  if (action?.kind !== "action") throw Error();
  action.name = "Different upgrade";
  const after = scan(rows);
  expect(after.result.next?.id).toBe(before.result.next?.id);
  expect(branches(after)).toBe(branches(before));
  strategy.goals.find((g) => g.id === "speed")!.minimum = 31;
  expect(scan(rows).result.next).toBeNull();
  recipe.minimum = 100;
  expect(branches(scan(rows))).toBeUndefined();
  strategy.rules[0]!.met.push("missing-goal");
  expect(() => scan(rows)).toThrow(/goal reference/);
});
it("blocks retired steps locally and honours explicit stop rules", () => {
  const removed = ["action:regal"];
  const { view, result } = scan(initial, removed);
  expect(result.next).toBeNull();
  expect(
    view.recipes.find((r) => r.id === "S-REGAL-SIDE")?.steps[0]?.blocked,
  ).toMatch(/unavailable/);
  const life = (rows: typeof initial) =>
    scan(rows, removed, sandals).matches.some((m) => m.id === "S-BOOTS-LIFE");
  expect(life(initial)).toBe(true);
  const rows = structuredClone(initial);
  for (const r of rows)
    if (r.kind === "recipe" && r.id === "recipe:S-BOOTS-LIFE")
      r.stopAt = ["Magic", "Rare"];
  expect(life(rows)).toBe(false);
});
it("keeps the selected branch across ranking changes and stops on withdrawal", () => {
  const { view, advice } = scan();
  const options = rankNext(view, advice, context).options;
  expect(options.length).toBeGreaterThan(1);
  const selected = options.at(-1)!;
  const pinned = { ...context, routePin: selected.key };
  expect(rankNext(view, advice, pinned).options.map((o) => o.key)).toEqual([
    selected.key,
  ]);
  expect(
    rankNext({ ...view, preview: true }, advice, pinned).first,
  ).toBeUndefined();
  const blocked = rankNext(
    {
      ...view,
      recipes: view.recipes.filter((r) => r.id !== selected.recipe.id),
    },
    advice,
    pinned,
  );
  expect(blocked.stop).toMatch(/Pinned route unavailable/);
  expect(blocked.first).toBeFalsy();
});

it("applies the reviewed recovery policy when only one branch is withdrawn", () => {
  const rows = structuredClone(initial);
  const recipe = rows.find((r) => r.id === "recipe:S-REGAL-SIDE");
  if (recipe?.kind !== "recipe") throw Error();
  const removed = [recipe.steps[0]!.alternatives[0]!.inputs[0]!];
  const read = () =>
    scan(rows, removed).view.recipes.find((r) => r.id === "S-REGAL-SIDE")!
      .steps[0]!;
  expect(read().blocked).toBeUndefined();
  expect(read().choices.length).toBeLessThan(
    recipe.steps[0]!.alternatives.length,
  );
  recipe.recovery = {
    onUnavailable: "stop",
    reason: "Review the side choice.",
  };
  expect(read().blocked).toContain("Review the side choice.");
});

it("keeps unavailable prices and insufficient budgets separate from eligibility", () => {
  const { view, advice } = scan();
  const eligible = rankNext(view, advice, context).first!;
  expect(eligible.row.cost).toBeGreaterThan(0);
  const pinned = { ...context, routePin: eligible.key };
  const poor = rankNext(view, advice, { ...pinned, budget: 0 });
  expect(poor.stop).toMatch(/Over budget/);
  expect(poor.first).toBeUndefined();
  const unpriced = {
    ...advice,
    rows: advice.rows.map((row) => ({
      ...row,
      cost: null,
      inputs: row.inputs.map((i) => ({ ...i, price: null })),
    })),
  };
  const unknown = rankNext(view, unpriced, pinned);
  expect(unknown.first).toBeUndefined();
  expect(unknown.options[0]?.row.cost).toBeNull();
  expect(unknown.stop).toMatch(/Missing price/);
});

it("ranks new routes, filters retired strategies first and refuses unsafe definitions", () => {
  const rows = structuredClone(initial);
  const first = rows.find((r) => r.kind === "strategy")!;
  const competing = {
    ...structuredClone(first),
    id: "route:second",
    priority: -3,
  };
  const recipe = facts.parse([
    {
      kind: "recipe",
      id: "recipe:unseen",
      category: "Boots",
      priority: -2,
      revision: 1,
      requires: [],
      goal: "Keep rolls",
      title: "New route",
      minimum: 10,
      stop: "Rescan",
      stopAt: ["Rare"],
      recovery: { onUnavailable: "stop", reason: "Keep it" },
      steps: [
        {
          rarity: "Magic",
          instruction: "Upgrade",
          alternatives: [{ action: "action:regal", inputs: [] }],
        },
      ],
    },
  ])[0]!;
  rows.push(competing, recipe);
  const resolve = (removed: string[] = []) =>
    resolveKnowledge(facts.parse(rows), new Set(removed), reference, "test");
  expect(resolve().strategies.map((s) => s.id)).toEqual([
    competing.id,
    first.id,
  ]);
  expect(resolve([first.id]).strategy?.id).toBe(competing.id);
  const { view, advice } = scan(rows);
  expect(rankNext(view, advice, context).options[0]?.recipe.id).toBe("unseen");
  competing.priority = 5;
  expect(resolve().strategy?.id).toBe(first.id);
  if (recipe.kind !== "recipe") throw Error();
  recipe.steps[0]!.alternatives[0]!.inputs.push("fake");
  expect(() => resolve()).toThrow();
  recipe.steps[0]!.alternatives[0]!.inputs = [];
  recipe.requires.push(recipe.id);
  expect(() => resolve()).toThrow(/cyclic/);
});
