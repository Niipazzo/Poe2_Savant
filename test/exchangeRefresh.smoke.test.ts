import { parseScan } from "../src/scanPrice";
import { rare } from "./item-samples";
import { DatabaseSync } from "node:sqlite";
import { it, expect, vi } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createRuntime } from "../packages/adapters/runtime";
import { exchangeLeague } from "../src/prices";
vi.mock("../src/gameVersion", () => ({
  detectGame: () =>
    Promise.resolve({ build: "unreviewed", version: "", patch: "" }),
}));
it("refreshes and reloads GGG quotes after a Steam update without approving crafting @smoke", async () => {
  const root = await mkdtemp(join(tmpdir(), "savant-exchange-"));
  const start = () => createRuntime(root, resolve("dist"), undefined, () => {});
  const fragment = "Metadata/Items/Pinnacle/BurningMonolithKey2";
  const from = "Metadata/Items/Currency/CurrencyModValues",
    to = "Metadata/Items/Currency/CurrencyAddModToRare";
  const request = vi.spyOn(globalThis, "fetch").mockImplementation((url) => {
    if (typeof url !== "string") throw Error("Expected URL string");
    return Promise.resolve(
      Response.json({
        next_change_id: Number(url.split("/").at(-1)) + 3600,
        markets: [
          {
            league: exchangeLeague,
            market_pair: [from, fragment],
            volume_traded: { [from]: 5168, [fragment]: 1895 },
          },
          {
            league: exchangeLeague,
            market_pair: [from, to],
            volume_traded: { [from]: 100, [to]: 20000 },
          },
        ],
      }),
    );
  });
  let runtime: Awaited<ReturnType<typeof start>> | undefined;
  try {
    runtime = await start();
    expect(request).not.toHaveBeenCalled();
    const reply = await runtime.dispatch(
      { version: 1, op: "refresh", token: runtime.read().token },
      () => true,
    );
    expect(reply.ok).toBe(true);
    expect(runtime.read().feed?.failed).toBe(false);
    expect(runtime.read().knowledge.blocked).toBe(true);
    await runtime.close();
    runtime = undefined;
    runtime = await start();
    expect(runtime.read().knowledge.league).toBe(exchangeLeague);
    const capture = await runtime.captureContext();
    expect(capture).toMatchObject({
      league: exchangeLeague,
      patch: "build:unreviewed",
      rates: [],
    });
    expect(capture).not.toHaveProperty("ledger");
    expect(runtime.read().knowledge.blocked).toBe(true);
    const quote = await runtime.dispatch(
      {
        version: 1,
        op: "quote",
        token: runtime.read().token,
        amount: 2,
        from,
        to,
      },
      () => true,
    );
    expect(quote.ok && quote.state.quote?.amount).toBe(400);
    expect(
      await runtime.quickTrade({
        status: "Trade",
        name: "Divine Orb",
        level: null,
      }),
    ).toBe("1 D");
    const copied = parseScan(
      "Item Class: Pinnacle Keys\r\nRarity: Currency\r\nFaded Crisis Fragment\r\n--------\r\nThe carvings it holds are too worn to decipher.\r\n--------\r\nCan be placed in a door in The Burning Monolith.",
      runtime.acquisition(),
    );
    if (copied.status !== "Trade") throw Error("Expected currency scan");
    expect(await runtime.quickTrade(copied)).toBe("2.7272 D");
    for (let i = 0; i < 2; i++) {
      const result = await runtime.dispatch(
        { version: 1, op: "inspect", text: rare },
        () => true,
        "game",
      );
      expect(result.ok).toBe(true);
    }
    const db = new DatabaseSync(join(root, "PoE2Savant", "knowledge.sqlite"), {
      readOnly: true,
    });
    try {
      expect(
        db
          .prepare(
            "SELECT count(*) n FROM scans WHERE trusted=0 AND status='Pending'",
          )
          .get()?.n,
      ).toBe(1);
    } finally {
      db.close();
    }
    expect(request).toHaveBeenCalledTimes(1);
    const due = runtime.read().feed!.next;
    await runtime.close();
    runtime = undefined;
    const clock = vi.spyOn(Date, "now").mockReturnValue(due + 1);
    try {
      request.mockResolvedValueOnce(
        new Response(null, { status: 429, headers: { "Retry-After": "7200" } }),
      );
      runtime = await start();
      await vi.waitFor(() => expect(runtime?.read().feed?.failed).toBe(true), {
        timeout: 5000,
      });
      expect(request).toHaveBeenCalledTimes(2);
      expect(runtime.read().feed?.next).toBe(due + 1 + 7200000);
      await runtime.close();
      clock.mockReturnValue(due + 3600001);
      runtime = await start();
      await runtime.dispatch(
        { version: 1, op: "refresh", token: runtime.read().token },
        () => true,
      );
      expect(request).toHaveBeenCalledTimes(2);
    } finally {
      clock.mockRestore();
    }
  } finally {
    request.mockRestore();
    await runtime?.close();
    await rm(root, { recursive: true, force: true });
  }
});
