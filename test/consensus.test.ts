import { it, expect } from "vitest";
import { priceMarkets } from "../src/consensus";
import type { TradePair } from "../src/records";
const prefix = "Metadata/Items/Currency/Currency";
const ex = prefix + "AddModToRare",
  div = prefix + "ModValues",
  chaos = prefix + "RerollRare",
  id = "Metadata/Items/Gems/Future";
const quote = (pairs: TradePair[]) =>
  priceMarkets(pairs).find((x) => x.id === id);
it("prices unmapped IDs directly without requiring Divine and preserves orientation", () => {
  expect(quote([[ex, id, 2, 1000]])).toMatchObject({
    units: 1000,
    price: 0.002,
  });
  expect(quote([[id, ex, 1, 9999]])).toMatchObject({
    price: 9999,
    confidence: "Thin",
  });
});
it("supports one bridge and refuses missing, zero volume and longer paths", () => {
  expect(
    quote([
      [id, chaos, 5, 10],
      [ex, chaos, 60, 20],
    ])?.price,
  ).toBe(6);
  expect(
    quote([
      [id, div, 3, 4],
      [div, chaos, 2, 4],
      [chaos, ex, 1, 9],
    ])?.price,
  ).toBeNull();
  expect(quote([[id, ex, 0, 10]])).toMatchObject({ units: 0, price: null });
});
it("resists a thin outlier and exposes all conflicting routes", () => {
  const pairs: TradePair[] = [
    [id, ex, 500, 500],
    [id, div, 400, 4],
    [div, ex, 1000, 100000],
    [id, chaos, 1, 100],
    [chaos, ex, 1000, 2000],
  ];
  expect(quote(pairs)).toMatchObject({
    price: 1,
    confidence: "Conflict",
    units: 901,
  });
  expect(quote(pairs)?.routes).toHaveLength(3);
});
it("sums own units once per market and orders zero before missing", () => {
  const all = priceMarkets(
    [
      [id, ex, 7, 3],
      [div, id, 1, 9],
      [chaos, ex, 0, 0],
    ],
    { historical: 0 },
  );
  expect(all.map((x) => x.units)).toEqual([16, 3, 1, 0, null]);
});

import { exchangeBook, projectBook } from "../src/consensus";
it("replaces the feed reference and controls every intermediate bridge", () => {
  const book = exchangeBook(
    [
      ["a", "b", 100, 200],
      ["b", "c", 100, 300],
      ["c", "d", 100, 400],
    ],
    { league: "L", at: 1 },
  );
  const q = (via: string[]) =>
    projectBook(book, {}, 1, new Map(), {
      reference: "d",
      bridges: new Set(via),
    }).find((r) => r.id === "a");
  expect(q(["b", "c"])?.price).toBe(24);
  expect(q(["b"])?.price).toBeNull();
});
