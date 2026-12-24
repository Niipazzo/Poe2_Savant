import { it, expect, describe } from "vitest";
import { normalize, openPreferences } from "../src/preferences";
describe("preferences", () => {
  it("round trips ordered scan currencies independently of overlay placement", () => {
    const p = openPreferences(":memory:");
    try {
      expect(p.read().scanUnits).toBeUndefined();
      p.save({ ...p.read(), scanUnits: ["a", "b"] });
      expect(p.read().scanUnits).toEqual(["a", "b"]);
    } finally {
      p.close();
    }
  });
  it.each([null, undefined, {}, { size: 4, corner: "invalid" }])(
    "uses defaults for %j",
    (value) =>
      expect(normalize(value)).toEqual({ size: "Medium", corner: "Top right" }),
  );
  it("preserves valid fields", () =>
    expect(normalize({ size: "Small", corner: "bad" })).toEqual({
      size: "Small",
      corner: "Top right",
    }));
});
