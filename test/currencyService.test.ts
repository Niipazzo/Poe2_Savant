import { it, expect } from "vitest";
import { currencyService, type Ledger } from "../src/currencyService";
import { capturedAmount } from "../src/captureRates";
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
