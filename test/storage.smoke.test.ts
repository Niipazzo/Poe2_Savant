import { release } from "../src/gameContext";
import { captureRates, capturedAmount } from "../src/captureRates";
import { quote } from "../src/techniques";
import { sessionRates, sessionTotal } from "../src/sessions";
import { returns } from "../src/returns";
import { tradePrice } from "../src/quickScan";
import { priceScan } from "../src/scanPrice";
import { compareAsks } from "../src/comparables";
import { type Evidence } from "../src/capture";
import { evidenceJournal, evaluateEvidence } from "../src/evidence";
import { reference } from "../src/pools";
import { assessMarket } from "../src/evaluation";
import { presets } from "../src/financial";
import { route } from "./item-samples";
import { guide } from "../src/strategies";
import { loadPrices } from "../src/exchange";
import { exchangeLeague } from "../src/prices";
import { vi } from "vitest";
import { marketBook, pinItem } from "../src/market";
import { discoveries } from "../src/discovery";
import { parseItem } from "../src/parser";
import { analyse } from "../src/catalogue";
import { normal } from "./item-samples";
import { loadCatalogue, catalogue } from "../src/definitions";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { readdir, mkdtemp, rm, readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { openStorage } from "../src/storage";
import type { Knowledge } from "../src/records";
const session = {
  kind: "session",
  id: "s",
  initial: "plain",
  current: "rare",
  valuation: null,
  spent: 3,
  currency: "ex",
} as const;
const history = {
  kind: "history",
  id: "h",
  session: "s",
  action: "upgrade",
  cost: 3,
  currency: "ex",
  outcome: "rare",
  at: 20,
} as const;
const rows: Knowledge[] = [
  {
    kind: "base",
    id: "b",
    name: "Ring",
    classification: "Jewellery",
    properties: { level: 4 },
  },
  {
    kind: "modifier",
    id: "m",
    classification: "prefix",
    metadata: {},
    verified: false,
  },
  {
    kind: "observation",
    id: "o",
    text: "private +7",
    values: [7],
    item: "Ring",
    at: 12,
  },
  {
    kind: "market",
    id: "p",
    equipment: "b",
    price: 10,
    currency: "ex",
    at: 13,
    source: "manual",
    league: "Standard",
    patch: "1",
  },
  {
    kind: "currency",
    id: "r",
    pair: "div/ex",
    rate: 234,
    source: "manual",
    at: 14,
  },
  session,
  history,
];
describe("knowledge @smoke", () => {
  let dir: string, path: string;
  const open = () => openStorage(path, resolve("dist/storage-worker.js"));
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "knowledge-"));
    path = join(dir, "knowledge.sqlite");
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  });
  it("replays pending pages once in the confirmed build, preserving evidence and review history", async () => {
    const db = await open();
    const scope = { league: "Test", patch: "build:123" };
    const other = { ...scope, patch: "build:122" };
    try {
      const journal = evidenceJournal(db, () => [reference]);
      const text = (n: number) => `Item Class: Boots
Rarity: Rare
Quiet Step
Rough Greaves
--------
Item Level: ${n}
--------
{ Prefix Modifier "Cheetah's" (Tier: 2) }
30% increased Movement Speed`;
      for (let n = 65; n < 81; n++) {
        const item = parseItem(text(n));
        if (item.status !== "Item") throw Error("fixture");
        const report = evaluateEvidence(item, n === 65 ? other : scope, []);
        await journal.save(report);
        if (n === 77) await journal.review(report.id, "sample");
      }
      const before = await journal.list();
      const run = () =>
        journal.replayPending(
          scope,
          (raw) => {
            const item = parseItem(raw);
            if (item.status === "Item")
              return evaluateEvidence(
                item,
                { ...scope, patch: reference.patch },
                [reference],
                false,
                scope,
              );
          },
          () => false,
        );
      await run();
      const after = await journal.list();
      expect(after).toHaveLength(16);
      for (const row of after) {
        const prior = before.find((a) => a.id === row.id)!;
        expect(row.text).toBe(prior.text);
        expect(row.at).toBe(prior.at);
        expect(row.notes).toEqual(prior.notes);
        expect(row.trustedScan).toBeUndefined();
        if (row.scope.patch === other.patch) expect(row).toEqual(prior);
        else {
          expect(row.checks[0]?.state).toBe("Verified");
          expect(row.previous?.[0]?.revision).toBe("none");
        }
      }
      await run();
      expect(await journal.list()).toEqual(after);
    } finally {
      await db.close();
    }
  });
  it("retains raw evidence and rejects unsupported review after restart", async () => {
    const text = `Item Class: Boots
Rarity: Rare
Quiet Step
Rough Greaves
--------
Item Level: 80
--------
{ Prefix Modifier "Cheetah's" (Tier: 3) }
30% increased Movement Speed`;
    const item = parseItem(text);
    if (item.status !== "Item") throw Error("fixture");
    const report = evaluateEvidence(item, { league: "Test", patch: "1.0" }, [
      reference,
    ]);
    const db = await open();
    try {
      const journal = evidenceJournal(db, () => [reference]);
      await Promise.all([journal.save(report), journal.save(report)]);
      expect(await journal.list()).toHaveLength(1);
    } finally {
      await db.close();
    }
    const reopened = await open();
    try {
      const journal = evidenceJournal(reopened, () => [reference]);
      await journal.review(report.id, "verified");
      const [row] = await journal.list();
      expect(row?.text).toBe(text);
      expect(row?.notes).toHaveLength(1);
      await journal.save(evaluateEvidence(item, report.scope, []));
      const changed = await journal.list();
      expect(changed).toHaveLength(1);
      expect(changed[0]).toMatchObject({
        at: row?.at,
        notes: row?.notes,
        text,
        revision: "none",
      });
      expect(changed[0]?.previous?.[0]?.checks[0]?.state).toBe("Conflict");
      expect(changed[0]?.checks[0]?.state).toBe("Pending");
      expect(row?.checks[0]?.state).toBe("Conflict");
      expect(await reopened.get("modifier", report.id)).toMatchObject({
        verified: false,
      });
    } finally {
      await reopened.close();
    }
  });
  it("shares normalized modifier facts across rolls and keeps the original evidence compressed", async () => {
    const db = await open();
    try {
      const journal = evidenceJournal(db, () => [reference]);
      for (const n of [27, 28, 27]) {
        const item = parseItem(`Item Class: Boots
Rarity: Rare
Quiet Step
Rough Greaves
--------
Item Level: 80
--------
{ Prefix Modifier "Novel" (Tier: 3) — Life }
+${n}(20-30) to Mystery`);
        if (item.status !== "Item") throw Error("fixture");
        await journal.save(
          evaluateEvidence(
            item,
            { league: "Test", patch: "1.0" },
            [reference],
            true,
          ),
        );
      }
      const result = await journal.list();
      expect(result).toHaveLength(2);
      expect(result[0]?.checks[0]?.state).toBe("Learned");
      expect((await journal.page("Conflicts", 0)).items).toHaveLength(0);
      expect((await journal.page("Learned", 0)).counts).toMatchObject({
        Learned: 2,
        All: 2,
      });
      await journal.recheck(
        [{ ...reference, revision: "updated" }],
        () => false,
      );
      const refreshed = await journal.list();
      expect(refreshed[0]?.revision).toBe("updated");
      expect(refreshed[0]?.previous?.[0]?.revision).toBe(reference.revision);
    } finally {
      await db.close();
    }
    const sql = new DatabaseSync(path, { readOnly: true });
    try {
      expect(sql.prepare("SELECT count(*) n FROM affixes").get()?.n).toBe(1);
      expect(
        sql
          .prepare("SELECT count(*) n FROM scans WHERE typeof(original)='blob'")
          .get()?.n,
      ).toBe(2);
      expect(
        sql
          .prepare(
            "SELECT min(value) lo,max(value) hi,count(*) n FROM scan_rolls",
          )
          .get(),
      ).toMatchObject({ lo: 27, hi: 28, n: 2 });
      expect(sql.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    } finally {
      sql.close();
    }
  });
  it("enriches a repeated plain copy with advanced evidence without recounting", async () => {
    const sample = (header: string, at: number) => {
      const item = parseItem(
        "Item Class: Boots\nRarity: Magic\nMisty Iron Greaves\n--------\nItem Level: 80\n--------\n" +
          header +
          "+3 to Mystery",
      );
      if (item.status !== "Item") throw new Error();
      return discoveries(item, analyse(item, catalogue), at);
    };
    const plain = sample("", 100);
    const advanced = sample('{ Prefix Modifier "Misty" (Tier: 4) }\n', 200);
    const db = await open();
    try {
      await db.observe(plain);
      expect(await db.observe(advanced)).toMatchObject([
        { count: 1, added: false },
      ]);
      await db.observe(plain);
      expect(await db.get("observation", plain[0]!.id)).toMatchObject({
        at: 100,
        context: { base: "Iron Greaves", affix: "Prefix", tier: 4 },
      });
      const row = plain[0]!;
      expect(
        await db.observe([
          {
            ...row,
            source: "player-confirmed",
            identity: "another",
            id: row.id + ":another",
          },
        ]),
      ).toMatchObject([{ count: 2 }]);
      expect(await db.observe(advanced)).toMatchObject([
        { count: 2, added: false },
      ]);
    } finally {
      await db.close();
    }
  });
  it("deduplicates across races and restart while retaining empirical bounds", async () => {
    function sample(value: number, at: number) {
      const item = parseItem(
        normal +
          "--------\nAdds " +
          value +
          "(1-10) to " +
          (12 - value) +
          " Mystery\nLeague: Test\nPatch: 1.0",
      );
      if (item.status !== "Item") throw new Error();
      return discoveries(item, analyse(item, catalogue), at)[0]!;
    }
    const a = sample(2, 100);
    const db = await open();
    try {
      await loadCatalogue(db);
      const results = await Promise.all([
        db.observe([a]),
        db.observe([sample(2, 110)]),
      ]);
      expect(results.map((r) => r[0]?.count)).toEqual([1, 1]);
      expect(await db.get("observation", a.id)).toEqual(a);
      await db.observe([{ ...a, id: a.id + ":second", identity: "second" }]);
    } finally {
      await db.close();
    }
    const next = await open();
    try {
      expect(await next.observe([a])).toEqual([
        {
          count: 2,
          added: false,
          ranges: [
            [2, 2],
            [10, 10],
          ],
        },
      ]);
      expect(await next.observe([sample(7, 120)])).toEqual([
        {
          count: 3,
          added: true,
          ranges: [
            [2, 7],
            [5, 10],
          ],
        },
      ]);
      expect(await next.get("observation", a.id)).toMatchObject({
        at: 100,
        league: "Test",
        patch: "1.0",
      });
      expect(await loadCatalogue(next)).toEqual(catalogue);
    } finally {
      await next.close();
    }
  });
  it("reopens the catalogue without modifying the database or overwriting other entries", async () => {
    const db = await open();
    try {
      await db.save(rows);
      expect(await loadCatalogue(db)).toEqual(catalogue);
      expect(await db.find("base", "Rough Greaves")).toHaveLength(1);
      expect(await db.get("base", "b")).toEqual(rows[0]);
    } finally {
      await db.close();
    }
    const before = await readFile(path);
    const next = await open();
    try {
      expect(await loadCatalogue(next)).toEqual(catalogue);
    } finally {
      await next.close();
    }
    expect((await readFile(path)).equals(before)).toBe(true);
  });
  it("keeps conflicting local definitions intact and out of the active revision", async () => {
    const db = await open();
    try {
      await loadCatalogue(db);
      const [base] = await db.find("base", "Rough Greaves");
      if (base?.kind !== "base") throw new Error("Missing seed");
      const conflict = { ...base, properties: { defence: "disputed" } };
      await db.save([conflict]);
      const active = await loadCatalogue(db);
      expect(active.bases.some((b) => b.name === base.name)).toBe(false);
      expect(await db.get("base", base.id)).toEqual(conflict);
    } finally {
      await db.close();
    }
  });
  it("recovers independent rates, comparable evidence and valuation by scan", async () => {
    const item = parseItem(normal);
    if (item.status !== "Item") throw Error("fixture");
    const pin = pinItem(item);
    const scope = { league: "Standard", patch: "", unit: "Ex" } as const;
    const db = await open();
    try {
      const book = marketBook(db);
      await book.save(scope, pin, {
        kind: "rates",
        raw: "Divine Orb,240,Ex\nPerfect Regal Orb,0.25,Div",
        source: "paste",
      });
      for (const [type, value] of [
        ["As-is", "1.2"],
        ["Listing", "2"],
        ["Sale", "1.5"],
        ["Hit", "2"],
        ["Miss", "0.1"],
      ] as const) {
        await book.save(scope, pin, {
          kind: "item",
          id: pin.id,
          type,
          value,
          currency: "Div",
          note: "Similar crown",
        });
      }
      await expect(
        book.save(scope, pin, {
          kind: "item",
          id: "wrong",
          type: "As-is",
          value: "1",
          currency: "Div",
          note: "",
        }),
      ).rejects.toThrow();
      await expect(
        book.save(scope, pin, {
          kind: "rates",
          raw: "Divine Orb,150,Ex\nFake,42,Ex",
          source: "paste",
        }),
      ).rejects.toThrow();
    } finally {
      await db.close();
    }
    const reopened = await open();
    try {
      const book = marketBook(reopened);
      const data = await book.read(scope, pin);
      expect(data.costs["Perfect Regal Orb"]).toBe(60);
      expect(data.values["As-is"]).toBe(288);
      expect(data.values.Hit).toBe(480);
      expect(data.values.Miss).toBe(24);
      expect(data.items).toHaveLength(5);
      expect(
        (await book.read({ ...scope, league: "Other" }, pin)).items,
      ).toHaveLength(0);
      expect(
        (await book.read({ ...scope, patch: "other" }, pin)).costs[
          "Perfect Regal Orb"
        ],
      ).toBeUndefined();
      expect(
        (await book.read(scope, { ...pin, id: "different" })).items,
      ).toHaveLength(0);
      expect(
        (await book.read({ ...scope, unit: "Div" }, pin)).costs[
          "Perfect Regal Orb"
        ],
      ).toBe(0.25);
    } finally {
      await reopened.close();
    }
  });
  it("prefers the last correction when timestamps tie across currencies", async () => {
    const item = parseItem(normal);
    if (item.status !== "Item") throw Error("fixture");
    const pin = pinItem(item);
    const scope = { league: "", patch: "", unit: "Ex" } as const;
    const db = await open();
    const clock = vi.spyOn(Date, "now").mockReturnValue(12345);
    try {
      const book = marketBook(db);
      for (const raw of [
        "Divine Orb,200,Ex\nChaos Orb,1,Ex",
        "Chaos Orb,2,Div",
      ])
        await book.save(scope, pin, { kind: "rates", raw, source: "paste" });
      for (const value of ["22", "31"])
        await book.save(scope, pin, {
          kind: "item",
          id: pin.id,
          type: "As-is",
          currency: "Ex",
          value,
          note: "",
        });
    } finally {
      clock.mockRestore();
      await db.close();
    }
    const after = await open();
    try {
      const book = marketBook(after);
      expect((await book.read(scope, pin)).costs["Chaos Orb"]).toBe(400);
      expect((await book.estimate(scope, pin))?.price).toBe(31);
      await book.save(scope, pin, {
        kind: "item",
        id: pin.id,
        type: "As-is",
        currency: "Chaos",
        value: "1.5",
        note: "",
      });
      expect(await book.estimate(scope, pin)).toMatchObject({
        currency: "Chaos",
        price: 1.5,
      });
      expect((await book.read(scope, pin)).values["As-is"]).toBe(600);
      expect(
        (await book.read({ ...scope, unit: "Div" }, pin)).values["As-is"],
      ).toBe(3);
    } finally {
      await after.close();
    }
  });
  it("persists league-specific raw hours and commits a refresh atomically", async () => {
    const db = await open();
    const row = {
      league: "Standard",
      market_pair: ["Metadata/B", "Metadata/A"],
      volume_traded: { "Metadata/A": 7, "Metadata/B": 2 },
    };
    const response = () =>
      Response.json({ next_change_id: 3600, markets: [row] });
    try {
      await loadPrices(db, vi.fn().mockResolvedValueOnce(response()))(3600000);
    } finally {
      await db.close();
    }
    const after = await open();
    try {
      const key = "poe2:3600000:Standard";
      const record = await after.get("digest", key);
      expect(record).toMatchObject({
        pairs: [["Metadata/A", "Metadata/B", 7, 2]],
      });
      const snapshot = await marketBook(after).read(
        { league: "Standard", patch: "", unit: "Ex" },
        null,
      );
      expect(snapshot.feed).toMatchObject({
        items: 2,
        pairs: 1,
        count: 0,
        failed: false,
      });
      if (record?.kind !== "digest") throw Error("Missing digest");
      await expect(
        after.save([
          { ...record, pairs: [["Metadata/A", "Metadata/B", 9, 9]] },
          { ...record, pairs: [["x", "y", -1, 3]] },
        ]),
      ).rejects.toThrow();
      expect(await after.get("digest", key)).toEqual(record);
    } finally {
      await after.close();
    }
  });
  it("shares one historical conversion across craft, session, return, scan and comparable prices", async () => {
    const db = await open();
    try {
      const item = parseItem(route.hit);
      if (item.status !== "Item") throw Error();
      const scope = {
        league: exchangeLeague,
        patch: release.patch,
        unit: "Ex",
      } as const;
      const at = Math.floor(Date.now() / 3600000) * 3600000;
      const prefix = "Metadata/Items/Currency/Currency";

      const ex = prefix + "AddModToRare",
        chaos = prefix + "RerollRare",
        regal = prefix + "UpgradeMagicToRare";
      const extra = "Metadata/Items/SoulCores/RuneFixture";
      const book = marketBook(db);
      const snapshot = { league: scope.league, at };
      expect(await book.convertAt(snapshot, 1, regal, ex, at)).toBeNull();
      await db.save([
        {
          kind: "feed",
          id: "ggg:poe2:currency:" + exchangeLeague,
          league: exchangeLeague,
          items: 3,
          at,
          next: at + 3600000,
          failed: false,
          etag: "",
          prices: [],
        },
        {
          kind: "digest",
          id: "poe2:" + at + ":" + exchangeLeague,
          at,
          league: exchangeLeague,
          pairs: [
            [chaos, regal, 20, 10],
            [ex, chaos, 300, 100],
            [ex, extra, 5000, 1000],
          ],
        },
      ]);
      expect(await book.convertAt(snapshot, 1, regal, ex, at)).toMatchObject({
        amount: 6,
        trusted: true,
      });
      expect(
        await book.convertAt(
          { ...snapshot, at: at - 3600000 },
          1,
          regal,
          ex,
          at,
        ),
      ).toBeNull();
      const data = await book.read(scope, null);
      const ledger = await book.exchangeLedger(
        scope,
        new Map([[extra, "Fixture Rune"]]),
      );
      if (!ledger) throw Error("Missing ledger");
      const updated = marketBook(db, {
        build: "new-steam-build",
        patch: "",
        version: "",
      });
      const unverified = { ...scope, patch: "" };
      expect((await updated.read(unverified, null)).ledger).toBeNull();
      const exchange = await updated.exchangeLedger(
        unverified,
        new Map([[extra, "Fixture Rune"]]),
      );
      if (!exchange)
        throw Error("Steam update blocked the public league exchange");
      expect(exchange.manual).toEqual([]);
      expect(
        tradePrice(
          { status: "Trade", name: "Fixture Rune", level: null },
          exchange,
          ex,
          at,
        ),
      ).toBe("5 Exalted Orb");
      expect(
        (await updated.exchangeLedger({ ...unverified, league: "other" }))
          ?.provider,
      ).toBeFalsy();
      expect(
        tradePrice(
          { status: "Trade", name: "Fixture Rune", level: null },
          ledger,
          ex,
          at,
        ),
      ).toBe("5 Exalted Orb");
      expect(data.ledger?.names[extra]).toBeUndefined();
      expect(
        (await book.exchangeLedger({ ...scope, league: "other" }))?.names[
          extra
        ],
      ).toBeUndefined();
      const name = "Regal Orb";
      const cost = quote([name], {
        ...data,
        staleCosts: [],
        stale: false,
      }).cost;
      expect(cost).toBe(6);
      expect(
        sessionTotal([name], 1, sessionRates(data.costs, data.quotes).rates),
      ).toBe(6);
      expect(
        returns(10, {
          cost: cost!,
          branches: [{ p: 1, next: { value: 30, success: true } }],
        })?.spend,
      ).toBe(6);
      expect(
        priceScan({ status: "Trade", name, level: null }, data, new Map(), at)
          ?.price,
      ).toBe("6.00 Ex");
      const ctx = { ...scope, at, rates: captureRates(data, at) };
      const ask = {
        context: ctx,
        base: item.base,
        level: item.level,
        mods: item.mods.map((m) => m.text.replace(/\([\d.-]+\)/g, "")),
        tiers: ["P2", "S1", "P1"],
        reviewed: true,
        amount: 20,
        unit: "Regal",
      } as unknown as Evidence;
      const rows = [1, 2, 3].map((amount, i) => ({
        ...ask,
        name: "Item" + i,
        amount,
      }));

      await book.save(scope, null, {
        kind: "rates",
        raw: "Regal Orb,99,Ex",
        source: "manual",
      });
      expect((await book.read(scope, null)).costs[name]).toBe(99);
      expect(compareAsks(item, ctx, rows, at + 1).current?.median).toBe(12);
      expect(capturedAmount(ctx, 11, "Regal")).toBeNull();
      expect(capturedAmount({ ...ctx, rates: [] }, 1, "Regal")).toBeNull();
      for (const change of [
        { at: at + 1 },
        { expiresAt: at },
        { at: at - 3600000 },
        { trusted: false },
      ]) {
        expect(
          capturedAmount(
            { ...ctx, rates: ctx.rates.map((r) => ({ ...r, ...change })) },
            1,
            "Regal",
          ),
        ).toBeNull();
      }
    } finally {
      await db.close();
    }
  });
  it("revalues a #30 digest offline without reactivating historical crafting odds", async () => {
    const db = await open();
    try {
      const item = parseItem(route.pair);
      if (item.status !== "Item") throw Error("fixture");
      const pin = pinItem(item),
        g = guide({ ...item, patch: "0.5.5" }, analyse(item, catalogue));
      const scope = { league: exchangeLeague, patch: "", unit: "Ex" } as const;
      const at = Math.floor(Date.now() / 3600000) * 3600000;
      const prefix = "Metadata/Items/Currency/Currency";
      const ex = prefix + "AddModToRare",
        div = prefix + "ModValues",
        life = prefix + "EssenceLife",
        greater = prefix + "GreaterEssenceLife";
      await db.save([
        {
          kind: "feed",
          id: "ggg:poe2:currency:" + exchangeLeague,
          league: exchangeLeague,
          items: 5,
          at,
          next: at + 3600000,
          failed: false,
          etag: "",
          prices: [],
        },
        {
          kind: "digest",
          id: "poe2:" + at + ":" + exchangeLeague,
          at,
          league: exchangeLeague,
          pairs: [
            [ex, div, 20000, 100],
            [ex, prefix + "RerollRare", 500, 50],
            [div, prefix + "RerollRare", 2, 50],
            [ex, life, 5000, 1000],
            [life, div, 20, 10],
            [ex, greater, 400, 10],
          ],
        },
      ]);
      const book = marketBook(db);
      for (const [type, value] of Object.entries({
        "As-is": 40,
      })) {
        await book.save(scope, pin, {
          kind: "item",
          id: pin.id,
          type,
          value: String(value),
          currency: "Ex",
          note: "Independent example",
        });
      }
      const read = () => book.read(scope, pin);
      const data = await read();
      expect(data.costs["Essence of the Body"]).toBe(5);
      const verdict = async () =>
        assessMarket(await read(), g, presets.Balanced, Date.now()).decision;
      expect((await verdict()).verdict).toBe("Manual Review");
      await book.save(scope, pin, {
        kind: "rates",
        raw: "Essence of the Body,5,Ex",
        source: "manual",
      });
      expect((await verdict()).verdict).toBe("Manual Review");
      await book.save(scope, pin, {
        kind: "item",
        id: pin.id,
        type: "Checked",
        value: "0.2",
        currency: "Div",
        note: "Independent check",
      });
      expect((await verdict()).verdict).toBe("Manual Review");
      expect((await read()).quotes.find((q) => q.id === life)?.units).toBe(
        1020,
      );
    } finally {
      await db.close();
    }
  });
  it("keeps the GGG snapshot separate from manual quotes across restarts", async () => {
    const scope = { league: exchangeLeague, patch: "", unit: "Ex" } as const;
    const db = await open();
    const currency = "Metadata/Items/Currency/Currency";
    const ex = currency + "AddModToRare";
    const digest = (next_change_id: number) => ({
      next_change_id,
      markets: [
        ["ModValues", 200],
        ["AddModToMagic", 3],
      ].map(([key, n]) => ({
        league: "Conquerors of Wraeclast",
        market_pair: [currency + key, ex],
        volume_traded: { [currency + key]: 1, [ex]: n },
      })),
    });
    const get = vi.fn().mockResolvedValueOnce(Response.json(digest(0)));
    try {
      await loadPrices(db, get)(10000);
      await marketBook(db).save(scope, null, {
        kind: "rates",
        raw: "Chaos Orb,9,Ex",
        source: "manual",
      });
    } finally {
      await db.close();
    }
    const next = await open();
    try {
      await loadPrices(next, get)(12000);
      expect(get).toHaveBeenCalledOnce();
      const book = marketBook(next);
      const data = await book.read(scope, null);
      expect(data.costs["Orb of Augmentation"]).toBe(3);
      expect(data.costs["Chaos Orb"]).toBe(9);
      expect(data.feed?.staleAt).toBe(3610000);
      get.mockRejectedValueOnce(Error("offline"));
      await loadPrices(next, get)(8000000);
      const offline = await book.read(scope, null);
      expect(offline.costs["Orb of Augmentation"]).toBe(3);
      expect(offline.feed).toMatchObject({
        failed: true,
        at: 0,
        checked: 10000,
      });
      expect(
        (await book.read({ ...scope, unit: "Div" }, null)).costs["Chaos Orb"],
      ).toBe(0.045);
      expect(get).toHaveBeenCalledTimes(2);
      expect(
        (await book.read({ ...scope, league: "Other" }, null)).rates,
      ).toHaveLength(0);
      expect(
        (await book.read({ ...scope, patch: "other" }, null)).rates,
      ).toHaveLength(0);
    } finally {
      await next.close();
    }
  });
  it("reopens all categories and looks up equipment and prices offline", async () => {
    const db = await open();
    try {
      await db.save(rows);
    } finally {
      await db.close();
    }
    const reopened = await open();
    try {
      for (const row of rows)
        expect(await reopened.get(row.kind, row.id)).toEqual(row);
      expect(await reopened.find("base", "Ring")).toEqual([rows[0]]);
      expect(await reopened.find("market", "b")).toEqual([rows[3]]);
      expect(await reopened.find("history", "s")).toEqual([history]);
    } finally {
      await reopened.close();
    }
    const check = new DatabaseSync(path, { readOnly: true });
    try {
      const plan = check.prepare(
        "EXPLAIN QUERY PLAN SELECT data FROM records WHERE kind=? AND lookup=? ORDER BY (data->>'at') DESC",
      );
      for (const kind of ["base", "market"])
        expect(plan.get(kind, "key")?.detail).toContain("by_lookup");
    } finally {
      check.close();
    }
    await expect(reopened.get("session", "s")).rejects.toThrow();
  });
  it("rolls back a session change on missing history parent", async () => {
    const db = await open();
    try {
      await db.save([session]);
      await expect(
        db.save([
          { ...session, spent: 17 },
          { ...history, session: "missing" },
        ]),
      ).rejects.toThrow();
      expect(await db.get("session", "s")).toEqual(session);
      expect(await db.get("history", "h")).toBeUndefined();
    } finally {
      await db.close();
    }
  });
  it.each([true, false])(
    "backs up an existing v1 database before conversion (valid=%s)",
    async (valid) => {
      const old = new DatabaseSync(path);
      old.exec(
        "PRAGMA application_id=0x53564e54;PRAGMA user_version=1;CREATE TABLE records(kind TEXT,id TEXT,data TEXT,lookup TEXT,PRIMARY KEY(kind,id))",
      );
      const entry = {
        kind: "observation",
        id: "original",
        item: "example",
        at: 12,
        text: "30% speed",
        values: [30],
      };
      old
        .prepare("INSERT INTO records VALUES(?,?,?,?)")
        .run(entry.kind, entry.id, JSON.stringify(entry), entry.item);
      if (!valid)
        old.exec("INSERT INTO records VALUES('observation','bad','{}','bad')");
      old.close();
      if (valid) {
        const db = await open();
        try {
          expect(await db.get("observation", entry.id)).toEqual(entry);
        } finally {
          await db.close();
        }
      } else await expect(open()).rejects.toThrow();
      const backup = (await readdir(dir)).find((name) =>
        name.endsWith(".bak"),
      )!;
      for (const file of [path, join(dir, backup)]) {
        const copy = new DatabaseSync(file, { readOnly: true });
        try {
          const migrated = valid && file === path;
          expect(copy.prepare("PRAGMA user_version").get()?.user_version).toBe(
            migrated ? 2 : 1,
          );
          expect(
            copy.prepare("PRAGMA integrity_check").get()?.integrity_check,
          ).toBe("ok");
          expect(copy.prepare("SELECT count(*) n FROM records").get()?.n).toBe(
            migrated ? 0 : valid ? 1 : 2,
          );
        } finally {
          copy.close();
        }
      }
    },
  );
  it("preserves empty files owned by another application", async () => {
    const db = new DatabaseSync(path);
    db.exec("PRAGMA application_id=1234");
    db.close();
    const before = await readFile(path);
    await expect(open()).rejects.toThrow();
    expect(await readFile(path)).toEqual(before);
  });
  it.each([0, 1, 2])(
    "refuses foreign schema %i without changing bytes",
    async (version) => {
      const db = new DatabaseSync(path);
      db.exec(
        `CREATE TABLE foreign_data(x); INSERT INTO foreign_data VALUES(1); PRAGMA user_version=${version}`,
      );
      db.close();
      const before = await readFile(path);
      await expect(open()).rejects.toThrow();
      expect(await readFile(path)).toEqual(before);
    },
  );
});
