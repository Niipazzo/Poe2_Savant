import { it, expect } from "vitest";
import { seed, resolveKnowledge, facts } from "../src/knowledge";
import { catalogue } from "../src/definitions";
import { reference, resolvePool } from "../src/pools";
import { names } from "../src/exchangeCatalogue";
import { parseItem } from "../src/parser";
import { route } from "./item-samples";
import { release } from "../src/gameContext";
import { choices, expand, startTree } from "../src/simulation";
import { discover } from "../src/routes";
import { techniques } from "../src/techniques";
import { plans } from "../src/returnPlans";
import { operations, type OperationRegistry } from "../src/actionPrograms";
const item = parseItem(route.start);
if (item.status !== "Item") throw Error();
const base = seed(catalogue, reference, names);
const token = {
  kind: "currency",
  id: "fixture:token",
  name: "Dawn Dust",
  requires: [],
};
const action = {
  kind: "action",
  id: "action:dawn",
  name: "Dawn Rite",
  from: "Normal",
  requires: [],
  costs: [token.id, token.id],
  conditions: { level: 1, categories: ["Boots"], tags: ["boots"] },
  effects: [
    { op: "rarity", value: "Magic" },
    { op: "add", value: 0 },
  ],
};
function setup(
  removed: string[] = [],
  row = action,
  registry: OperationRegistry = operations,
) {
  if (item.status !== "Item") throw Error();
  const active = resolveKnowledge(
    facts.parse([...base, token, row]),
    new Set(removed),
    reference,
    "test",
    registry,
  );
  const view = {
    ...resolvePool([active.pool], item, release),
    actions: active.actions,
  };
  const c = {
    view,
    prices: { "Dawn Dust": 3 },
    uncertain: [],
    goal: "MovementVelocity",
    floor: 0,
    limit: 80,
  };
  const s = startTree(c);
  const advice = techniques(item, view, {
    costs: c.prices,
    quotes: [],
    staleCosts: [],
    stale: false,
  });
  return { c, s, advice };
}
it("composes a priced action from reviewed data and removes it across consumers", () => {
  const { c, s, advice } = setup();
  expect(advice.rows.find((r) => r.name === action.name)?.cost).toBe(6);
  expect(plans(c.view).some((p) => p.name === action.name)).toBe(true);
  const page = expand(c, s, action.id);
  expect(page.action?.cost).toBe(6);
  expect(page.branches[0]?.state).toMatchObject({
    spent: 6,
    rarity: "Magic",
    mass: null,
  });
  expect(
    discover(c, s, 6).paths.some((p) => p.first === action.id && p.cost === 6),
  ).toBe(true);
  expect(discover(c, s, 5).paths.some((p) => p.first === action.id)).toBe(
    false,
  );
  for (const id of [action.id, token.id]) {
    const off = setup([id]);
    expect(choices(off.c, off.s).some((a) => a.id === action.id)).toBe(false);
    expect(off.advice.rows.some((r) => r.name === action.name)).toBe(false);
    expect(
      discover(off.c, off.s, 100).paths.some((p) => p.first === action.id),
    ).toBe(false);
    expect(expand(off.c, off.s, action.id).branches).toEqual([]);
  }
});
it("requires a registered operation and preserves uncertainty", () => {
  const extension = { ...action, effects: [{ op: "mystery", value: 1 }] };
  expect(() => setup([], extension)).toThrow();
  const registry = new Map(operations);
  registry.set("mystery", () => ({
    kind: "rescan",
    reason: "Inspect in game",
  }));
  const { c, s } = setup([], extension, registry);
  const result = expand(c, s, action.id);
  expect(result.branches).toMatchObject([
    {
      result: "Unknown",
      state: { mass: null, installed: [], stop: "Inspect in game" },
    },
  ]);
  expect(discover(c, s, 100).paths.some((p) => p.first === action.id)).toBe(
    false,
  );
});
