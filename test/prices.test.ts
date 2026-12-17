import { describe, it, expect } from "vitest";
import { currencyPrice, convert, parsePrices } from "../src/prices";

describe("local market prices", () => {
  it("converts in either direction without intermediate rounding", () => {
    expect(convert(1.25, "Div", "Ex", 240)).toBe(300);
    expect(convert(36, "Ex", "Div", 240)).toBeCloseTo(0.15);
    expect(convert(0.25, "Ex", "Ex", null)).toBe(0.25);
  });
  it.each([null, 0, -1, Infinity, NaN])(
    "rejects missing or invalid rates %s",
    (rate) => {
      expect(convert(1, "Div", "Ex", rate)).toBeNull();
    },
  );
  it("accepts spreadsheet rows and canonical names", () => {
    expect(
      parsePrices("divine orb,240,ex\nPerfect Orb of Augmentation\t0.125\tDiv"),
    ).toEqual([
      { name: "Divine Orb", price: 240, currency: "Ex" },
      { name: "Perfect Orb of Augmentation", price: 0.125, currency: "Div" },
    ]);
  });
  it.each([
    "",
    "Divine Orb,1,Div",
    "Divine Orb,0,Ex",
    "Divine Orb,-1,Ex",
    "Chaos Orb,NaN,Ex",
    "Chaos Orb,3,???",
    "Fake,1,Ex",
    "Chaos Orb,1,Ex\nchaos orb,3,Div",
    "Chaos Orb,1,Ex\nFake,3,Ex",
  ])("rejects the entire paste %#", (raw) =>
    expect(() => parsePrices(raw)).toThrow(),
  );
});

it("formats currency lists to two places without turning tiny prices into zero", () => {
  expect(currencyPrice(242.997366, "Ex")).toBe("243.00 Ex");
  expect(currencyPrice(0.015, "Div")).toBe("0.02 Div");
  expect(currencyPrice(0.001, "Div")).toBe("<0.01 Div");
  expect(currencyPrice(null, "Ex")).toBe("Rate missing");
});
