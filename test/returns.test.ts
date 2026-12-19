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
  );
  expect(result.current).toMatchObject({
    count: 3,
    median: 21,
    low: 20,
    high: 24,
  });
  expect(compareAsks(item, ctx, rows, 86400200).current).toBeNull();
  expect(compareAsks(item, ctx, rows.slice(0, 2), 200).current).toBeNull();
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
it("stops a losing recovery and never treats stopping on a miss as a hit", () => {
  const plan = {
    name: "Transmute",
    group: "Life",
    effect: "Life",
    p: 0.25,
    verified: true,
    recovery: "Body",
  };
  expect(outcomeTree(plan, 2, 100, null, 8, 50)).toBeNull();
  const path = outcomeTree(plan, 2, 100, 45, 8, 50)!;
  expect(returns(20, path)).toMatchObject({
    spend: 2,
    max: 2,
    success: 25,
    end: 58.75,
  });
});
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { localAsks } from "../src/askSignals";
it("reads local converted asks beyond unrelated results and isolates one extra mod @smoke", () => {
  const item = parseItem(route.hit);
  if (item.status !== "Item") throw Error();
  const dir = mkdtempSync(join(tmpdir(), "savant-comps-"));
  const file = join(dir, "test.db");
  try {
    const db = new DatabaseSync(file);
    try {
      db.exec(
        "PRAGMA user_version=1; CREATE TABLE asks(id INTEGER PRIMARY KEY,payload TEXT NOT NULL)",
      );
      const insert = db.prepare("INSERT INTO asks(payload) VALUES (?)");
      // Seed a single fixture without 206 separate disk commits.

      db.exec("BEGIN");
      for (let i = 0; i < 206; i++) {
        const extra = i >= 3 && i < 6;
        insert.run(
          JSON.stringify({
            context: {
              patch: "1.0",
              league: "L",
              at: 100,
              rates: [
                {
                  name: "Divine Orb",
                  currency: "Ex",
                  source: "manual",
                  at: 90,
                  price: 10,
                },
              ],
            },
            name: "Name " + i,
            level: item.level,
            base: i >= 6 ? "Other" : item.base,
            mods: [
              ...item.mods.map((m) => m.text),
              ...(extra ? ["+35% to Cold Resistance"] : []),
            ],
            tiers: ["P2", "S1", "P1", "S2"],
            reviewed: true,
            unit: "Divine",
            amount: i + 1,
          }),
        );
      }
      db.exec("COMMIT");
    } finally {
      db.close();
    }
    const scope = { league: "L", patch: "1.0" };
    const result = localAsks(file, item, scope, 200);
    expect(result?.current?.median).toBe(20);
    expect(result?.added["+#% to cold resistance"]?.median).toBe(50);
    expect(localAsks(file, item, scope, 99)?.current).toBeNull();
    expect(
      localAsks(file, item, { ...scope, league: "other" }, 200)?.current,
    ).toBeNull();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
import { modifierLabel } from "../src/modifierLabel";
it("names the projectile roll without exposing its internal group key", () => {
  expect(modifierLabel("AdditionalArrowChanceCanExceed100%")).toBe(
    "Bow Attacks · Surpassing chance to fire an additional Projectile",
  );
  expect(modifierLabel("IncreasedLife")).toBe("Increased Life");
});
it("uses frozen asks, separates weaker rolls and checks distinct later asks", () => {
  const item = parseItem(route.hit);
  if (item.status !== "Item") throw Error();
  const day = 86400000,
    scope = { league: "L", patch: "1.0" };
  const ask = (i: number, at: number, amount = 2) => {
    return {
      name: "Item" + i,
      level: item.level,
      base: item.base,
      mods: item.mods.map((m) => m.text),
      tiers: ["P2", "S1", "P1"],
      reviewed: true,
      reviewedAt: at,
      unit: "Divine",
      amount,
      context: {
        ...scope,
        at,
        rates: [
          {
            name: "Divine Orb",
            price: 10,
            currency: "Ex",
            source: "manual",
            at,
          },
        ],
      },
    } as unknown as Evidence;
  };
  const old = [1, 2, 3].map((i) => ask(i, 1)),
    fresh = [1, 4, 5].map((i) => ask(i, day + 1));
  const nearby = [6, 7, 8].map((i) => ({
    ...ask(i, day + 1),
    mods: fresh[0]!.mods.map((s) => s.replace("30%", "25%")),
  }));
  const run = (rows: Evidence[]) => compareAsks(item, scope, rows, 2 * day);
  const pairs = fresh.map((r) => ({
    ...r,
    mods: [...r.mods, "+25 to Strength", "+33 to Intelligence"],
    tiers: [...r.tiers, "S2", "S1"],
  }));
  expect(run(pairs).added["+# to intelligence & +# to strength"]?.count).toBe(
    3,
  );
  expect(
    run(
      fresh.map((r) => ({
        ...r,
        context: {
          ...r.context,
          rates: r.context.rates.map((q) => ({ ...q, at: day + 2 })),
        },
      })),
    ).current,
  ).toBeNull();
  expect(
    run(
      fresh.map((r) => ({
        ...r,
        context: {
          ...r.context,
          rates: r.context.rates.map((q) => ({
            ...q,
            source: "GGG · Stale price",
          })),
        },
      })),
    ).current,
  ).toBeNull();
  const result = run([...old, ...fresh, ...nearby, ask(9, 2 * day + 1)]);
  expect(result.current).toMatchObject({ median: 20, count: 3 });
  expect(result.nearby?.count).toBe(3);
  expect(result.previous?.median).toBe(20);
  expect(result.validation).toMatchObject({ count: 2, within: 2 });
  expect(
    run([...old.map((r) => ({ ...r, reviewedAt: 2 * day })), ...fresh])
      .previous,
  ).toBeNull();
  expect(
    run(fresh.map((r) => ({ ...r, context: { ...r.context, rates: [] } })))
      .current,
  ).toBeNull();
});
