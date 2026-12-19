import { it, expect } from "vitest";
import { resolveValue, type ValuationFact } from "../src/valueEvidence";
const scope = { context: "patch-a", state: "roll:10-20", currencyId: "coin" };
const range: ValuationFact = {
  ...scope,
  kind: "range",
  source: "review",
  at: 4000000,
  low: 30,
  high: 50,
  confirmed: true,
};
const sale: ValuationFact = {
  ...range,
  kind: "sale",
  source: "receipt",
  low: 40,
  high: 40,
};
const resolve = (...rows: ValuationFact[]) =>
  resolveValue(
    scope,
    4000000,
    rows.map((r) => () => [r]),
  );
it("prefers exact sold observations and preserves uncertainty on fallback", () => {
  expect(resolve(range, sale)).toMatchObject({
    kind: "sale",
    low: 40,
    high: 40,
  });
  expect(resolve({ ...sale, kind: "ask" }, range)).toMatchObject({
    low: 30,
    high: 50,
    confidence: "Estimated",
  });
  expect(
    resolve({ ...sale, context: "old" }, { ...sale, at: 1 }, range)?.kind,
  ).toBe("range");
});
it("abstains for conflicts, missing bounds and unconfirmed estimates", () => {
  expect(resolve(sale, { ...sale, low: 41, high: 41 }, range)).toBeNull();
  expect(resolve({ ...range, high: Infinity })).toBeNull();
  expect(resolve({ ...sale, kind: "estimate", confirmed: false })).toBeNull();
});
