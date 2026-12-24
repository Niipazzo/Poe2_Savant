import { it, expect } from "vitest";
import { quickAdvice, exchangeUnits, tradePrice } from "../src/quickScan";
import type { Ledger } from "../src/currencyService";
const now = Date.now();
it("shows a labelled last direct exchange price for an older digest only in scope", () => {
  const scan = { status: "Trade", name: "Example", level: null } as const;
  const book: Ledger = {
    ...ledger,
    manual: [],
    provider: { league: "L", patch: "P", at: now, pairs: [["a", "b", 10, 40]] },
  };
  expect(tradePrice(scan, book, "b", now + 3900000)).toBe("Last 65m · ≈4 Coin");
  expect(
    tradePrice(scan, { ...book, league: "other" }, "b", now + 3900000),
  ).toBe("Price unavailable");
  expect(tradePrice(scan, book, "b", now + 86400000)).toBe("Price unavailable");
});
const ledger: Ledger = {
  league: "L",
  patch: "P",
  account: "b",
  names: { Example: "a", Coin: "b" },
  labels: { Example: "Example", Coin: "Coin" },
  manual: [{ from: "a", to: "b", price: 2, at: now }],
  provider: null,
};
it("quotes one copied unit locally and rejects stale or ambiguous evidence", () => {
  const scan = { status: "Trade", name: "Example", level: null } as const;
  expect(tradePrice(scan, ledger, "b", now)).toBe("2 Coin");
  expect(tradePrice(scan, ledger, "b", now + 86400000)).toBe(
    "Price unavailable",
  );
  expect(
    tradePrice(scan, { ...ledger, labels: { Coin: "Example" } }, "b", now),
  ).toBe("Price unavailable");
  expect(exchangeUnits(ledger)).toHaveLength(2);
});
it("only suggests a short single confirmed craft", () => {
  const card = {
    price: "4 Coin",
    amount: 4,
    verdict: "Craft",
    action: "a",
    stale: false,
    plans: [
      { id: "a", name: "Regal Orb", inputs: ["Regal Orb"], recovery: null },
    ],
  };
  expect(quickAdvice({ ...card, amount: null })).toBe(
    "Item scanned · No suggestion",
  );
  expect(quickAdvice(card)).toBe("4 Coin · Use Regal Orb");
  expect(quickAdvice({ ...card, verdict: "Manual Review" })).toContain(
    "Check app",
  );
  expect(quickAdvice({ ...card, stale: true })).not.toContain("Use");
  expect(quickAdvice({ ...card, plans: [] })).toContain("Check app");
});
