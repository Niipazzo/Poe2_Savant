import { it, expect } from "vitest";
import { currencyService, type Ledger } from "../src/currencyService";
import { capturedAmount } from "../src/captureRates";
import { PriceDisplay } from "../src/priceDisplay";
const ledger: Ledger = {
  league: "L",
  patch: "P",
  account: "dust",
  names: { "Dawn Dust": "dust", "Moon Coin": "coin", "Regal Orb": "orb" },
  labels: {},
  manual: [],
  provider: {
    league: "L",
    patch: "P",
    at: 100,
    pairs: [
      ["orb", "coin", 20, 40],
      ["coin", "dust", 100, 300],
    ],
  },
};
it("defaults ledger captures and unconfigured display to the explicit account", () => {
  const ctx = {
    ledger,
    league: ledger.league,
    patch: ledger.patch,
    rates: [],
    at: 100,
  };
  expect(capturedAmount(ctx, 2, "coin")).toBe(6);
  expect(
    capturedAmount(
      { ...ctx, ledger: { ...ledger, provider: null } },
      2,
      "coin",
    ),
  ).toBeNull();
  expect(
    PriceDisplay.from({ ledger, rates: [], exchange: null }).format(6),
  ).toBe("6 Dawn Dust");
});
it("freezes direct, inverse and bridged evidence in the selected unit", () => {
  const fx = currencyService(ledger);
  expect(fx.quote(3, "coin", "dust", 100)).toMatchObject({
    amount: 9,
    trusted: true,
  });
  expect(fx.quote(6, "dust", "coin", 100)).toMatchObject({
    amount: 2,
    trusted: true,
  });
  expect(fx.quote(2, "orb", "dust", 100)).toMatchObject({
    amount: 12,
    route: ["orb", "coin", "dust"],
    at: 100,
    liquidity: 20,
    trusted: true,
  });
  expect(
    capturedAmount(
      { league: "L", patch: "P", at: 100, rates: [], ledger },
      2,
      "Regal",
      "dust",
    ),
  ).toBe(12);
});
it("blocks stale, conflicting, missing, foreign and over-capacity spending", () => {
  const fx = currencyService(ledger);
  expect(fx.quote(21, "orb", "dust", 100).reason).toBe("Thin");
  expect(fx.quote(1, "orb", "dust", 3600100).reason).toBe("Stale");
  expect(fx.quote(1, "other", "dust", 100).trusted).toBe(false);
  expect(
    currencyService({ ...ledger, patch: "other" }).quote(1, "orb", "dust", 100)
      .trusted,
  ).toBe(false);
  expect(
    currencyService({
      ...ledger,
      provider: {
        ...ledger.provider!,
        pairs: [...ledger.provider!.pairs, ["orb", "dust", 10, 90]],
      },
    }).quote(1, "orb", "dust", 100).reason,
  ).toBe("Conflict");
});

it("retains both manual pairs sharing a source and never masks a conflicting direct quote", () => {
  const manual = [
    { from: "coin", to: "orb", at: 100, price: 0.5 },
    { from: "coin", to: "dust", at: 100, price: 3 },
  ];
  expect(
    currencyService({ ...ledger, provider: null, manual }).quote(
      2,
      "orb",
      "dust",
      100,
    ),
  ).toMatchObject({ amount: 12, trusted: true });
  const provider = {
    ...ledger.provider!,
    pairs: [
      ...ledger.provider!.pairs,
      ["orb", "dust", 20, 200] as import("../src/conversion").Pair,
    ],
  };
  const fx = currencyService({
    ...ledger,
    provider,
    manual: [{ from: "orb", to: "dust", price: 6, at: 100 }],
  });
  expect(fx.quote(1, "orb", "dust", 100)).toMatchObject({
    amount: 6,
    trusted: false,
    reason: "Conflict",
  });
});

it("bounds multi-hop routes and propagates translated bottlenecks and oldest evidence", () => {
  const l: Ledger = {
    ...ledger,
    names: { ...ledger.names, Crown: "crown" },
    provider: {
      ...ledger.provider!,
      pairs: [...ledger.provider!.pairs, ["dust", "crown", 12, 48]],
    },
  };
  const fx = currencyService(l);
  expect(fx.quote(2, "orb", "crown", 100)).toMatchObject({
    amount: 48,
    route: ["orb", "coin", "dust", "crown"],
    trusted: true,
    liquidity: 2,
  });
  expect(fx.quote(3, "orb", "crown", 100).trusted).toBe(false);
  expect(
    currencyService({ ...l, maxHops: 2 }).quote(2, "orb", "crown", 100).amount,
  ).toBeNull();
  const stale = currencyService({
    ...l,
    manual: [{ from: "dust", to: "crown", price: 4, at: 0 }],
  });
  expect(stale.quote(1, "orb", "crown", 3600000)).toMatchObject({
    reason: "Stale",
    trusted: false,
    at: 0,
  });
  const conflict = currencyService({
    ...l,
    provider: {
      ...l.provider!,
      pairs: [
        ...l.provider!.pairs,
        ["orb", "x", 20, 20],
        ["x", "y", 20, 20],
        ["y", "crown", 20, 20],
      ],
    },
    names: { ...l.names, x: "x", y: "y" },
  });
  expect(conflict.quote(1, "orb", "crown", 100).reason).toBe("Conflict");
});

it("keeps historical abbreviations out of current payments and display decisions", () => {
  const now = Date.now();
  const book: Ledger = {
    ...ledger,
    names: { "Exalted Orb": "old", "Moon Coin": "coin", "Dawn Dust": "dust" },
    labels: { "Moon Coin": "Ex", "Dawn Dust": "Ex" },
    provider: {
      league: "L",
      patch: "P",
      at: now,
      pairs: [
        ["old", "dust", 100, 200],
        ["coin", "dust", 100, 500],
      ],
    },
  };
  const fx = currencyService(book);
  expect(fx.quote(2, "Ex", "dust", now)).toMatchObject({
    amount: null,
    trusted: false,
    reason: "Missing",
  });
  const receipt = { amount: 2, unit: "Ex" };
  const context = { league: "L", patch: "P", at: now, ledger: book, rates: [] };
  expect(capturedAmount(context, receipt.amount, receipt.unit)).toBe(4);
  expect(receipt).toEqual({ amount: 2, unit: "Ex" });
  expect(fx.quote(2, "coin", "dust", now).amount).toBe(10);
  const display = PriceDisplay.from({ ledger: book, rates: [], exchange: 1 });
  expect(display.format(2, "coin")).toBe("10 Ex");
  expect(display.format(2, "Ex")).toBe("2 Ex");
  const withdrawn = { ...book, provider: null };
  expect(
    currencyService(withdrawn).quote(2, "coin", "dust", now),
  ).toMatchObject({ amount: null, trusted: false, reason: "Missing" });
  expect(capturedAmount({ ...context, ledger: withdrawn }, 2, "Ex")).toBeNull();
});
