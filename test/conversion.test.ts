import { it, expect } from "vitest";
import { currencyBook, type Observation } from "../src/conversion";
const scope = { league: "future", at: 3600000 };
const pair = (a: string, b: string, x = 10, y = 20): Observation => ({
  ...scope,
  pair: [a, b, x, y],
});
const book = (...rows: Observation[]) => currencyBook(scope, rows);
it("converts new identities directly, in reverse and via a common intermediate without a reference orb", () => {
  const graph = book(pair("a", "b"), pair("b", "c", 100, 300));
  expect(graph.convert(4, "a", "b", scope.at)).toMatchObject({
    amount: 8,
    trusted: true,
    route: ["a", "b"],
    liquidity: 10,
  });
  expect(graph.convert(8, "b", "a", scope.at)?.amount).toBe(4);
  expect(graph.convert(4, "a", "c", scope.at)).toMatchObject({
    amount: 24,
    route: ["a", "b", "c"],
    at: scope.at,
    confidence: "Single route",
    trusted: true,
  });
  expect(graph.convert(24, "c", "a", scope.at)?.amount).toBe(4);
  expect(graph.convert(2, "c", "c", scope.at)?.amount).toBe(2);
  expect(graph.convert(2, "unknown", "unknown", scope.at)).toBeNull();
  expect(graph.convert(Number.MAX_VALUE, "a", "b", scope.at)).toBeNull();
});
it("never trusts mixed, missing, stale, thin, conflicting or future evidence", () => {
  expect(
    book(pair("a", "b", 2, 100), pair("b", "c", 10, 50)).convert(
      1,
      "a",
      "c",
      scope.at,
    ),
  ).toMatchObject({ confidence: "Thin", trusted: false, liquidity: 0.2 });
  const ab = pair("a", "b"),
    bc = pair("b", "c");
  for (const bad of [
    { ...bc, at: 0 },
    { ...bc, league: "other" },
    pair("b", "c", 0),
  ]) {
    expect(book(ab, bad).convert(1, "a", "c", scope.at)).toBeNull();
  }
  for (const now of [scope.at - 1, scope.at + 3600000, NaN])
    expect(book(ab).convert(1, "a", "b", now)?.trusted).toBe(false);
  expect(
    book(ab, bc, pair("a", "c")).convert(1, "a", "c", scope.at),
  ).toMatchObject({ trusted: false, confidence: "Conflict" });
  expect(book(pair("a", "b", 1)).convert(1, "a", "b", scope.at)).toMatchObject({
    trusted: false,
    confidence: "Thin",
  });
  expect(
    book(ab, pair("b", "a", 8, 80)).convert(1, "a", "b", scope.at),
  ).toBeNull();
  expect(
    currencyBook(scope, [ab, bc], new Set()).convert(1, "a", "c", scope.at),
  ).toBeNull();
});
