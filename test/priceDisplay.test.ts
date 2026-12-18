import { it, expect } from "vitest";
import { PriceDisplay } from "../src/priceDisplay";
import { openPreferences } from "../src/preferences";
it("chooses units at one Divine before rounding, without altering inputs", () => {
  const p = new PriceDisplay({ divine: 249.44, chaos: 2, small: "Chaos" });
  expect(p.format(2460.1)).toBe("9.86 Div");
  expect(p.format(249.44)).toBe("1 Div");
  expect(p.format(249)).toBe("124.5 Chaos");
  expect(p.format(0.5, "Div")).toBe("62.36 Chaos");
  expect(p.format(2460.1, "Ex", true)).toBe("9.86 Div");
  expect(p.format(0.001)).toBe("<0.01 Chaos");
  expect(p.format(0)).toBe("0 Chaos");
});
it("keeps the original units when exchange evidence is missing", () => {
  const p = new PriceDisplay({ divine: null, chaos: 0, small: "Chaos" });
  expect(p.format(2450)).toBe("2,450 Ex");
  expect(p.format(4, "Div")).toBe("4 Div");
  expect(p.format(null)).toBe("Unknown");
});
it("persists the selected small currency independently of market inputs", () => {
  const prefs = openPreferences(":memory:");
  try {
    prefs.save({ ...prefs.read(), small: "Chaos" });
    expect(prefs.read().small).toBe("Chaos");
    expect(prefs.marketScope().unit).toBe("Ex");
  } finally {
    prefs.close();
  }
});

it("keeps historical price age separate from the next manual refresh", () => {
  const feed = { failed: false, staleAt: 7200000 };
  expect(PriceDisplay.isStale({ source: "GGG", at: 0 }, feed, 4000000)).toBe(
    false,
  );
  expect(PriceDisplay.isStale({ source: "GGG", at: 0 }, feed, 7200000)).toBe(
    true,
  );
  expect(
    PriceDisplay.isStale({ source: "GGG · Stale price", at: 0 }, feed, 4000000),
  ).toBe(true);
  expect(PriceDisplay.isStale({ source: "manual", at: 0 }, feed, 4000000)).toBe(
    true,
  );
});
