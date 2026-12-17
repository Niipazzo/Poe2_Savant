import { it, expect, vi } from "vitest";
import { loadPrices, parseOverview } from "../src/exchange";
import { materials, exchangeLeague, ids } from "../src/prices";
import type { Feed } from "../src/records";
const hour = 3600000,
  now = 10 * hour;
const pair = (
  a: string,
  b: string,
  x: number,
  y: number,
  league = exchangeLeague,
) => {
  const prefix = "Metadata/Items/Currency/Currency";
  return {
    league,
    market_pair: [prefix + a, prefix + b],
    volume_traded: { [prefix + a]: x, [prefix + b]: y },
  };
};
const base = pair("ModValues", "AddModToRare", 2, 400);
const snapshot = {
  next_change_id: 36000,
  markets: [
    base,
    pair("AddModToRare", "AddModToMagic", 30, 10),
    pair("EssenceLife", "ModValues", 10, 1),
    pair("ModValues", "AddModToRare", 1, 999, "Other"),
    pair("Corrupt", "ModValues", 0, 10),
  ],
};
it("maps every material and derives both orientations and Divine crosses from traded volume", () => {
  expect(new Set(Object.values(ids))).toEqual(
    new Set([...materials, "Exalted Orb"]),
  );
  expect(parseOverview(snapshot, 36000)).toEqual(
    expect.arrayContaining([
      { name: "Orb of Augmentation", price: 3, currency: "Ex" },
      { name: "Divine Orb", price: 200, currency: "Ex" },
      { name: "Essence of the Body", price: 20, currency: "Ex" },
    ]),
  );
  expect(parseOverview(snapshot, 36000)).toHaveLength(4);
});
it.each([
  {},
  null,
  { ...snapshot, markets: [] },
  { ...snapshot, next_change_id: 1 },
  { ...snapshot, markets: [base, base] },
])("rejects incomplete or wrong hour %#", (input) =>
  expect(() => parseOverview(input, 36000)).toThrow(),
);
it("only requests the preceding hour on demand, coalesces, retains old prices and honours throttling", async () => {
  let stored: Feed | undefined;
  const db = {
    get: () => Promise.resolve(stored),
    save: (rows: Feed[]) => {
      stored = rows[0];
      return Promise.resolve();
    },
  };
  const get = vi
    .fn()
    .mockResolvedValueOnce(Response.json(snapshot))
    .mockResolvedValueOnce(
      Response.json(
        { ...snapshot, next_change_id: 39600, markets: [base] },
        { headers: { "Cache-Control": "Max-Age=4000" } },
      ),
    )
    .mockResolvedValueOnce(
      new Response(null, { status: 429, headers: { "Retry-After": "7200" } }),
    )
    .mockResolvedValueOnce(
      Response.json(snapshot, { headers: { "Cache-Control": "NO-STORE" } }),
    );
  const run = loadPrices(db, get);
  await Promise.all([run(now), run(now)]);
  expect(get).toHaveBeenCalledOnce();
  expect(get.mock.calls[0]?.[0]).toBe(
    "https://web.poecdn.com/api/currency-exchange/poe2/32400",
  );
  const second = await run(now + hour);
  expect(
    second.prices.find((r) => r.name === "Essence of the Body")?.retainedAt,
  ).toBe(now);
  await run(now + 2 * hour);
  expect(get).toHaveBeenCalledTimes(2);
  const failed = await run(now + 3 * hour);
  expect(failed.next).toBe(now + 5 * hour);
  expect(failed.prices).toEqual(second.prices);
  expect((await run(now + 5 * hour)).failed).toBe(true);
});
