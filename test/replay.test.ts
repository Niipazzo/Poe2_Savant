import { it, expect } from "vitest";
import { decodeProvider } from "../src/replay";
it("accepts equivalent pair formats and rejects malformed offline evidence", async () => {
  const scope = {
    league: "Fixture",
    patch: "1.0",
    revision: "r",
    manifest: "a",
    at: 100,
  };
  const direct = decodeProvider(
    { ...scope, pairs: [["a", "b", 10, 50]] },
    scope,
  );
  const volumes = decodeProvider(
    { ...scope, trades: [{ base: "a", quote: "b", sold: 10, received: 50 }] },
    scope,
  );
  expect(await direct(scope)).toEqual(await volumes(scope));
  expect(() =>
    decodeProvider({ ...scope, pairs: [["a", "b", -1, 50]] }, scope),
  ).toThrow();
  expect(() =>
    decodeProvider({ ...scope, pairs: [], revision: "old" }, scope),
  ).toThrow();
});
