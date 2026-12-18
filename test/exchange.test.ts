import { it, expect, vi } from "vitest";
import { feedStatus, loadPrices, parseOverview } from "../src/exchange";
import { materials, exchangeLeague, ids } from "../src/prices";
import type { Knowledge } from "../src/records";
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
function memory() {
  const rows = new Map<string, Knowledge>();
  const db = {
    get: (_kind: string, id: string) => Promise.resolve(rows.get(id)),
    save: (batch: Knowledge[]) => {
      for (const r of batch) rows.set(r.id, r);
      return Promise.resolve();
    },
  };
  return { db, rows };
}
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
  const { db } = memory();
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
  await run(now + 2 * hour - 1);
  expect(get).toHaveBeenCalledTimes(2);
  const failed = await run(now + 2 * hour);
  expect(failed.next).toBe(now + 4 * hour);
  expect(failed.prices).toEqual(second.prices);
  expect((await run(now + 5 * hour)).failed).toBe(true);
});

it("retains unmapped IDs and exact volumes across sparse public hours without a Divine market", async () => {
  const { db, rows } = memory();
  const point = (i: number) => "Metadata/Items/Gems/Unknown" + i;
  const markets = Array.from({ length: 699 }, (_, i) => ({
    league: exchangeLeague,
    market_pair: [point(i + 1), point(0)],
    volume_traded: { [point(0)]: 5, [point(i + 1)]: i === 698 ? 0 : 2 },
  }));
  const first = {
    next_change_id: 36000,
    markets: [
      ...markets,
      pair("A", "B", 1, 2, "Standard"),
      pair("A", "B", 1, 2, "Guild (PL12345)"),
    ],
  };
  const get = vi
    .fn()
    .mockResolvedValueOnce(Response.json(first))
    .mockResolvedValueOnce(
      Response.json({
        ...first,
        next_change_id: 39600,
        markets: markets.slice(0, 1),
      }),
    );
  const run = loadPrices(db, get);
  expect(await run(now)).toMatchObject({
    failed: false,
    items: 700,
    pairs: 699,
    leagues: [exchangeLeague, "Standard"],
  });
  const digest = rows.get("poe2:36000000:" + exchangeLeague);
  if (digest?.kind !== "digest") throw Error("Missing hour");
  expect(digest.pairs).toContainEqual([point(0), point(1), 5, 2]);
  expect(await run(now + hour)).toMatchObject({
    items: 700,
    pairs: 1,
    leagues: [exchangeLeague],
  });
  expect(rows.get("poe2:" + exchangeLeague)).toMatchObject({
    lastSeen: { [point(0)]: now + hour, [point(699)]: now },
  });
  expect(rows.get("poe2:36000000:" + exchangeLeague)).toBe(digest);
  expect(JSON.stringify([...rows.values()])).not.toContain("PL12345");
});

it("does not refresh old quote dates when a league has only zero volume", async () => {
  const { db } = memory();
  const get = vi
    .fn()
    .mockResolvedValueOnce(Response.json(snapshot))
    .mockResolvedValueOnce(
      Response.json({
        next_change_id: 39600,
        markets: [pair("ModValues", "AddModToRare", 0, 0)],
      }),
    );
  const run = loadPrices(db, get);
  await run(now);
  const saved = await run(now + hour);
  expect(saved.pairs).toBe(1);
  expect(saved.prices.find((p) => p.name === "Divine Orb")).toMatchObject({
    retainedAt: now,
    price: 200,
  });
  expect(feedStatus(saved)).toMatchObject({
    at: now,
    staleAt: 0,
    failed: false,
  });
});

it("replays one completed hour without duplicating a reversed pair or changing volumes", async () => {
  const { db, rows } = memory();
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json(snapshot))
    .mockResolvedValueOnce(
      Response.json({
        ...snapshot,
        markets: snapshot.markets.map((m) => ({
          ...m,
          market_pair: [...m.market_pair].reverse(),
        })),
      }),
    );
  const run = loadPrices(db, request);
  const first = await run(now);
  const raw = structuredClone(
    [...rows.values()].filter((r) => r.kind === "digest"),
  );
  rows.set(first.id, { ...first, next: 0 });
  await run(now);
  expect(request).toHaveBeenCalledTimes(2);
  expect([...rows.values()].filter((r) => r.kind === "digest")).toEqual(raw);
});

it("expires historical cache locks after one hour, including saved pre-fix feeds", async () => {
  const { db, rows } = memory();
  const get = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json(snapshot, {
        headers: { "Cache-Control": "public,max-age=31536000" },
      }),
    )
    .mockResolvedValueOnce(
      Response.json({ ...snapshot, next_change_id: 39600 }),
    );
  const run = loadPrices(db, get);
  const first = await run(now);
  expect(first.next).toBe(now + hour);
  const legacy = { ...first, next: now + 31536000000 };
  delete legacy.retryUntil;
  rows.set(first.id, legacy);
  expect(feedStatus(legacy).next).toBe(now + hour);
  await run(now + hour - 1);
  expect(get).toHaveBeenCalledOnce();
  await run(now + hour);
  expect(get).toHaveBeenCalledTimes(2);
  expect(get.mock.calls[1]?.[0]).toMatch(/36000$/);
});
it("honours explicit Retry-After even with an immutable digest", async () => {
  const { db } = memory();
  const get = vi.fn().mockResolvedValue(
    Response.json(snapshot, {
      headers: { "Cache-Control": "max-age=31536000", "Retry-After": "7200" },
    }),
  );
  const run = loadPrices(db, get);
  expect(feedStatus(await run(now)).next).toBe(now + 2 * hour);
  await run(now + hour);
  expect(get).toHaveBeenCalledOnce();
});
