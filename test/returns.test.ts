import { it, expect } from "vitest";
import { returns, breakEven, rank, type Tree } from "../src/returns";
import { presets } from "../src/financial";
import { compareAsks } from "../src/comparables";
import { parseItem } from "../src/parser";
import { route } from "./item-samples";
import type { Evidence } from "../src/capture";
const hit = { value: 100, success: true },
  miss = { value: 10, success: false };
const tree: Tree = {
  cost: 5,
  branches: [
    { p: 0.5, next: hit },
    {
      p: 0.5,
      next: {
        cost: 10,
        branches: [
          { p: 0.4, next: hit },
          { p: 0.6, next: miss },
        ],
      },
    },
  ],
};
it("charges recovery only on misses and limits maximum spend", () => {
  expect(returns(20, tree)).toEqual({
    end: 73,
    spend: 10,
    max: 15,
    profit: 43,
    roi: 430,
    success: 70,
    loss: 30,
  });
  expect(
    returns(20, { cost: 0, branches: [{ p: 1, next: hit }] })?.roi,
  ).toBeNull();
  expect(
    returns(20, { cost: 1, branches: [{ p: 0.5, next: hit }] }),
  ).toBeNull();
  expect(breakEven(20, 5, 100, 10)).toBeCloseTo(1 / 6);
  expect(breakEven(20, 5, 20, 10)).toBeNull();
});
it("keeps a pin on price reversal and blocks excess spend and uncertain offers", () => {
  const a = { id: "ES", tree },
    b = {
      id: "Hybrid",
      tree: {
        cost: 4,
        branches: [{ p: 1, next: { value: 72, success: true } }],
      },
    };
  const run = (price: number, pin = "", remaining = 50) =>
    rank(
      20,
      [
        a,
        {
          ...b,
          tree: {
            ...b.tree,
            branches: [{ p: 1, next: { value: price, success: true } }],
          },
        },
      ],
      presets.Balanced,
      remaining,
      pin,
    );
  expect(run(72).best).toBe("Hybrid");
  expect(run(60).best).toBe("ES");
  expect(run(60, "Hybrid").selected).toBe("Hybrid");
  expect(run(60, "ES", 14).best).toBe("Hybrid");
  expect(run(60, "ES", 14).selected).toBeNull();
  expect(rank(20, [a], presets.Conservative, 50, "").best).toBeNull();
  expect(
    rank(20, [{ ...a, uncertain: true }], presets.Balanced, 50, "").best,
  ).toBeNull();
});
it("matches whole listings with comparable rolls and no duplicate or stale evidence", () => {
  const item = parseItem(route.hit);
  if (item.status !== "Item") throw Error();
  const ctx = { league: "L", patch: "1.0", at: 100, rates: [] };
  const ask = {
    context: ctx,
    base: item.base,
    level: item.level,
    mods: item.mods.map((m) => m.text.replace(/\([\d.-]+\)/g, "")),
    tiers: ["P2", "S1", "P1"],
    reviewed: true,
    amount: 20,
    unit: "Exalted",
  } as unknown as Evidence;
  const rows = [20, 21, 24].map((amount, i) => ({
    ...ask,
    name: "Item" + i,
    amount,
  }));
  const result = compareAsks(
    item,
    ctx,
    [
      ...rows,
      rows[0]!,
      { ...ask, ambiguous: true },
      { ...ask, reviewed: false, unknown: 1 },
      { ...ask, mods: ["irrelevant"] },
      { ...ask, context: { ...ctx, patch: "other" } },
    ],
    200,
    {},
  );
  expect(result.current).toMatchObject({
    count: 3,
    median: 21,
    low: 20,
    high: 24,
  });
  expect(compareAsks(item, ctx, rows, 86400200, {}).current).toBeNull();
  expect(compareAsks(item, ctx, rows.slice(0, 2), 200, {}).current).toBeNull();
});
import { outcomeTree } from "../src/returnPlans";
it("recomputes expected spend and risk with recovery, and refuses unknown odds", () => {
  const plan = {
    name: "Transmute",
    group: "Life",
    effect: "Life",
    p: 0.25,
    verified: true,
    recovery: "Body",
  };
  const path = outcomeTree(plan, 2, 100, 10, 8, 50)!;
  expect(returns(20, path)).toEqual({
    end: 62.5,
    spend: 8,
    max: 10,
    profit: 34.5,
    success: 100,
    loss: 0,
    roi: 431.25,
  });
  expect(outcomeTree({ ...plan, p: null }, 2, 100, 10, 8, 50)).toBeNull();
});
