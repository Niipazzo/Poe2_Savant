import { describe, it, expect, vi } from "vitest";
import { parseOverview, loadPrices } from "../src/ninja";
import type { Feed } from "../src/records";
const snapshot = {
  core: { primary: "divine", rates: { exalted: 200 } },
  items: [
    { id: "divine", name: "Divine Orb" },
    { id: "exalted", name: "Exalted Orb" },
    { id: "aug", name: "Orb of Augmentation" },
  ],
  lines: [
    { id: "divine", primaryValue: 1 },
    { id: "exalted", primaryValue: 0.005 },
    { id: "aug", primaryValue: 0.0125 },
  ],
};
describe("poe.ninja exchange", () => {
  it("uses the listed Ex rate and preserves raw Divine fractions", () => {
    expect(parseOverview(snapshot)).toEqual([
      { name: "Divine Orb", price: 200, currency: "Ex" },
      { name: "Exalted Orb", price: 1, currency: "Ex" },
      { name: "Orb of Augmentation", price: 0.0125, currency: "Div" },
    ]);
  });
  it.each([
    null,
    {},
    { ...snapshot, core: { primary: "unknown" } },
    { ...snapshot, lines: [] },
    { ...snapshot, items: [] },
    { ...snapshot, lines: [...snapshot.lines, ...snapshot.lines] },
  ])("refuses an unsafe snapshot %#", (payload) =>
    expect(() => parseOverview(payload)).toThrow(),
  );
  it("reuses the cached result, revalidates and respects throttling across calls", async () => {
    let stored: Feed | undefined;
    const db = {
      get: () => Promise.resolve(stored),
      save: (rows: Feed[]) => {
        stored = rows[0];
        return Promise.resolve();
      },
    };
    const request = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json(snapshot, { headers: { etag: '"abc"' } }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 304 }))
      .mockResolvedValueOnce(
        new Response(null, { status: 429, headers: { "retry-after": "7200" } }),
      );
    const run = loadPrices(db, request);
    const now = 1000000000;
    await Promise.all([run(now), run(now)]);
    await loadPrices(db, request)(now + 3599000);
    expect(request).toHaveBeenCalledOnce();
    const validated = await run(now + 3600000);
    expect(validated.at).toBe(now);
    expect(validated.checked).toBe(now + 3600000);
    expect(request.mock.calls[1]?.[1]).toMatchObject({
      headers: { "If-None-Match": '"abc"' },
    });
    const failed = await run(now + 7200000);
    expect(failed.failed).toBe(true);
    expect(stored?.prices).toHaveLength(3);
    await loadPrices(db, request)(now + 10800000);
    expect(request).toHaveBeenCalledTimes(3);
  });
});
describe("manual refresh boundaries", () => {
  it("measures server cooldown from receipt and keeps freshness independent", async () => {
    let stored: Feed | undefined;
    const db = {
      get: () => Promise.resolve(stored),
      save: (rows: Feed[]) => {
        stored = rows[0];
        return Promise.resolve();
      },
    };
    const clock = vi.spyOn(Date, "now").mockReturnValue(10000);
    try {
      const get = vi
        .fn()
        .mockImplementationOnce(() => {
          clock.mockReturnValue(16000);
          return Promise.resolve(
            Response.json(snapshot, {
              headers: { "Cache-Control": "public, Max-Age=7200" },
            }),
          );
        })
        .mockResolvedValueOnce(
          new Response(null, {
            status: 429,
            headers: { "Retry-After": new Date(18000000).toUTCString() },
          }),
        );
      const first = await loadPrices(db, get)();
      expect(first.next).toBe(7216000);
      expect(first.checked).toBe(16000);
      clock.mockReturnValue(7216000);
      const failure = await loadPrices(db, get)();
      expect(failure.next).toBe(18000000);
      expect(failure.checked).toBe(first.checked);
      expect(failure.at).toBe(first.at);
      expect(failure.prices).toEqual(first.prices);
      clock.mockReturnValue(17999999);
      await loadPrices(db, get)();
      expect(get).toHaveBeenCalledTimes(2);
    } finally {
      clock.mockRestore();
    }
  });
  it("rejects no-store without erasing the prior snapshot", async () => {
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
        Response.json(snapshot, { headers: { "Cache-Control": "NO-STORE" } }),
      );
    const run = loadPrices(db, get);
    const first = await run(1000);
    const result = await run(3601000);
    expect(result.failed).toBe(true);
    expect(result.prices).toEqual(first.prices);
    expect(result.at).toBe(1000);
  });
});
it("keeps a missing currency stale when the rest of the feed updates", async () => {
  let stored: Feed | undefined;
  const db = {
    get: () => Promise.resolve(stored),
    save: (rows: Feed[]) => {
      stored = rows[0];
      return Promise.resolve();
    },
  };
  const large = {
    ...snapshot,
    items: [...snapshot.items, { id: "regal", name: "Regal Orb" }],
    lines: [...snapshot.lines, { id: "regal", primaryValue: 0.25 }],
  };
  const get = vi
    .fn()
    .mockResolvedValueOnce(Response.json(large))
    .mockResolvedValueOnce(Response.json(snapshot))
    .mockResolvedValueOnce(new Response(null, { status: 304 }));
  const run = loadPrices(db, get);
  await run(5000);
  await run(3605000);
  const updated = await run(7205000);
  expect(updated.prices.find((r) => r.name === "Regal Orb")).toMatchObject({
    retainedAt: 5000,
    price: 0.25,
  });
  expect(
    updated.prices.find((r) => r.name === "Orb of Augmentation"),
  ).not.toHaveProperty("retainedAt");
});
