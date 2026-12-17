import { it, expect } from "vitest";
import { limits, eligibility, readProfiles, initial } from "../src/financial";
const balanced = limits(initial);
it("loads documented Ex presets", () => {
  expect(initial.active).toBe("Balanced");
  expect(balanced).toEqual({
    trade: 20,
    investment: 150,
    profit: 30,
    roi: 50,
    loss: 30,
  });
  expect(limits({ ...initial, active: "Conservative" })).toEqual({
    trade: 20,
    investment: 50,
    profit: 20,
    roi: 75,
    loss: 15,
  });
  expect(limits({ ...initial, active: "Aggressive" })).toEqual({
    trade: 20,
    investment: 500,
    profit: 50,
    roi: 30,
    loss: 50,
  });
});
it("checks independent inclusive limits on supplied Ex and percentage metrics", () => {
  expect(eligibility(balanced, balanced)).toEqual({ sell: true, craft: true });
  expect(eligibility(balanced, { ...balanced, trade: 19 })).toEqual({
    sell: false,
    craft: true,
  });
  for (const metric of [
    { investment: 151 },
    { profit: 29 },
    { roi: 49 },
    { loss: 31 },
    { profit: -1 },
  ]) {
    expect(eligibility(balanced, { ...balanced, ...metric })).toEqual({
      sell: true,
      craft: false,
    });
  }
  expect(eligibility(balanced, {})).toEqual({ sell: null, craft: null });
  for (const bad of [
    { roi: NaN },
    { loss: 101 },
    { investment: -1 },
    { profit: Infinity },
  ])
    expect(eligibility(balanced, { ...balanced, ...bad }).craft).toBeNull();
});
it("validates all profiles and respects explicit zero and high ROI", () => {
  const custom = { ...initial, Balanced: { investment: 0, roi: 125.5 } };
  expect(eligibility(limits(readProfiles(custom)), balanced).craft).toBe(false);
  expect(limits(custom).investment).toBe(0);
  for (const invalid of [
    { trade: -1 },
    { loss: 101 },
    { investment: Infinity },
    { other: 0 },
    { profit: "2" },
    null,
    [],
  ])
    expect(() => readProfiles({ ...initial, Aggressive: invalid })).toThrow();
  expect(() => readProfiles({ ...initial, active: "bad" })).toThrow();
});
