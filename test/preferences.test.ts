import { it, expect, describe } from "vitest";
import { normalize } from "../src/preferences";
describe("preferences", () => {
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
