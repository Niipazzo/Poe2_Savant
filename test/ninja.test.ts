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
    await run(now + 3600000);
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
