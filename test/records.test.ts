import { it, expect } from "vitest";
import { isRecord } from "../src/records";
const quote = {
  kind: "currency",
  id: "a",
  pair: "div/ex",
  rate: 2,
  source: "cache",
  at: 123,
};
it("keeps unknown context distinct from confirmed prices", () => {
  expect(isRecord(quote)).toBe(true);
  expect(isRecord({ ...quote, league: "Standard", patch: "1" })).toBe(true);
});
it.each([
  null,
  {},
  { ...quote, rate: 0 },
  { ...quote, rate: Infinity },
  { ...quote, source: " " },
  { ...quote, at: -1 },
  { ...quote, kind: "unknown" },
  { ...quote, patch: 42 },
])("rejects malformed records %j", (value) => {
  expect(isRecord(value)).toBe(false);
});
