import { openStorage } from "../src/storage";
import { PriceDisplay } from "../src/priceDisplay";
import { initial as profiles } from "../src/financial";
import { priceInspection } from "../src/pricing";
import { capturedAmount } from "../src/captureRates";
import { quote } from "../src/techniques";
import { marketBook } from "../src/market";
import { resolve } from "node:path";
import { evaluateEvidence } from "../src/evidence";
import { it, expect } from "vitest";
import { seed, resolveKnowledge } from "../src/knowledge";
import { catalogue } from "../src/definitions";
import { reference } from "../src/pools";
import { names } from "../src/exchangeCatalogue";
import { resourceNames } from "../src/resources";
const currencies = new Map([...resourceNames, ...names]);
it("resolves all bootstrap facts together", () => {
  const rows = seed(catalogue, reference, currencies);
  const active = resolveKnowledge(rows, new Set(), reference, "test");
  expect(active.book).toEqual(catalogue);
  expect(active.pool.mods).toEqual(reference.mods);
});

import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { hash, loadKnowledge } from "../src/knowledgeStore";
import { release, resolveContext } from "../src/gameContext";
import { guide } from "../src/strategies";
import { analyse } from "../src/catalogue";
import { parseItem } from "../src/parser";
import { route } from "./item-samples";
import type { Entity } from "../src/knowledge";
import { buildSync } from "esbuild";
import { spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { reviewInfo, approveReview } from "../src/knowledgeStore";
it.each(["before", "after"])(
  "recovers a terminated writer %s commit @smoke",
  (when) => {
    const f = fixture();
    try {
      const regal = f
        .rows()
        .find((x) => x.kind === "currency" && x.name === "Regal Orb")!;
      f.apply(
        { remove: [{ id: regal.id, reason: "removed" }] },
        undefined,
        false,
      );
      const review = reviewInfo(f.home)!;
      expect(review.changes.some((x) => x.includes("regal"))).toBe(true);
      approveReview(f.home, review.digest);
      const source = buildSync({
        stdin: {
          contents: `
 import {DatabaseSync} from "node:sqlite";
 import {loadKnowledge} from "./src/knowledgeStore";
 import {catalogue} from "./src/definitions";
 import {reference} from "./src/pools";
 const exec=DatabaseSync.prototype.exec;
 DatabaseSync.prototype.exec=function(sql){
 if(sql==="COMMIT"){
 if(process.argv[3]==="after")exec.call(this,sql);
 process.kill(process.pid,"SIGKILL")
 }
 return exec.call(this,sql)
 }
 loadKnowledge(process.argv[2],catalogue,reference)
 `,
          resolveDir: process.cwd(),
        },
        bundle: true,
        platform: "node",
        format: "esm",
        write: false,
      }).outputFiles[0]!.text;
      const child = spawnSync(
        process.execPath,
        ["--input-type=module", "-", f.home, when],
        { input: source, encoding: "utf8" },
      );
      expect(child.status).not.toBe(0);
      expect(child.error).toBeUndefined();
      expect(child.stderr).not.toContain("Error:");
      const count = () => {
        const db = new DatabaseSync(join(f.home, "active-knowledge.sqlite"));
        try {
          return db.prepare("SELECT count(*) AS n FROM reviews").get()?.n;
        } finally {
          db.close();
        }
      };
      expect(count()).toBe(when === "before" ? 0 : 1);
      const first = f.open();
      expect(first.currencies.has(regal.id)).toBe(false);
      expect(first.pool.revision).not.toBe(f.initial.pool.revision);
      expect(f.open().pool.revision).toBe(first.pool.revision);
      expect(count()).toBe(1);
      expect(() => approveReview(f.home, review.digest)).toThrow();
    } finally {
      f.close();
    }
  },
  30000,
);
it("distinguishes unconfirmed omissions, changed facts and additions before approval @smoke", () => {
  const f = fixture();
  try {
    const rows = f.rows();
    const index = rows.findIndex(
      (x) => x.kind === "currency" && x.name === "Regal Orb",
    );
    const [removed] = rows.splice(index, 1);
    const currency = rows.find((x) => x.kind === "currency")!;
    currency.label = "Renamed";
    rows.push({ ...currency, id: "fixture:new", name: "New", label: "New" });
    f.apply({}, rows, false);
    const review = reviewInfo(f.home)!;
    expect(review.removed).toEqual([]);
    expect(review.changes).toEqual(
      expect.arrayContaining([
        "Missing evidence · " + removed!.id,
        "Changed · currency · " + currency.id,
        "Added · currency · fixture:new",
        "Affected · action:regal",
      ]),
    );
    approveReview(f.home, review.digest);
    const rejected = f.open();
    expect(rejected.accepted).toBe(false);
    expect(rejected.currencies.has(removed!.id)).toBe(true);
  } finally {
    f.close();
  }
});
it.each([true, false])(
  "shows indirect losses before approval and preserves confirmed withdrawals through rollback (omit %s) @smoke",
  (omit) => {
    const f = fixture();
    try {
      const rows = [...f.rows(), ...buildSamples()];
      expect(f.apply({}, rows).builds).toHaveLength(2);
      const snapshot = f.snapshot().snapshot;
      const remove = rows
        .filter(
          (r) =>
            r.kind === "modifier" &&
            [r.tier?.group, r.definition?.group].includes("IncreasedLife"),
        )
        .map((x) => ({ id: x.id, reason: "removed" }));
      expect(remove).toHaveLength(9);
      f.apply(
        { remove },
        omit
          ? rows.filter((x) => !remove.some((r) => r.id === x.id))
          : undefined,
        false,
      );
      const review = reviewInfo(f.home)!;
      expect(review.changes).toEqual(
        expect.arrayContaining([
          "Eligible builds before · build:echo, build:plain",
          "Eligible builds after · none",
          "Affected · build:echo · Echo runner",
          "Affected · build:plain · Plain runner",
        ]),
      );
      for (const id of ["build:echo", "build:plain"])
        expect(
          review.changes.some(
            (x) =>
              x.startsWith("disabled · ") &&
              x.endsWith("archetype:runner → " + id),
          ),
        ).toBe(true);
      approveReview(f.home, review.digest);
      const activated = f.open();
      expect(activated.status).toBe(
        omit ? "Activated" : "Confirmed exclusions",
      );
      expect(activated.builds).toHaveLength(0);
      const rollback = f.apply({ rollback: snapshot });
      expect(rollback.status).toBe("Rolled back");
      expect(rollback.builds).toHaveLength(0);
    } finally {
      f.close();
    }
  },
);
function fixture() {
  const home = mkdtempSync(join(tmpdir(), "active-"));
  const file = (id: string) => join(home, "knowledge-" + id + ".json");
  const open = () => loadKnowledge(home, catalogue, reference);
  writeFileSync(file("export-request"), "");
  const initial = open();
  const boots = parseItem(
    'Item Class: Boots\nRarity: Rare\nQuiet Step\nRough Greaves\n--------\nItem Level: 80\n--------\n{ Prefix Modifier "Cheetah\'s" (Tier: 3) }\n30% increased Movement Speed',
  );
  if (boots.status !== "Item") throw Error();
  expect(
    evaluateEvidence(boots, release, [initial.pool]).checks[0]?.state,
  ).toBe("Conflict");
  const rows = () =>
    JSON.parse(readFileSync(file("export"), "utf8")) as Entity[];
  const snapshot = () =>
    JSON.parse(readFileSync(file("status"), "utf8")) as {
      parent: string;
      snapshot: string;
    };
  function apply(changes: object = {}, candidate?: Entity[], approved = true) {
    const body = JSON.stringify(candidate ?? []);
    if (candidate) writeFileSync(file("replacement"), body);
    const review = JSON.stringify({
      parent: snapshot().parent,
      build: release.build,
      patch: release.patch,
      checked: "2026-12-19",
      source: "https://example.org/review",
      permission: "private-local",
      verified: true,
      remove: [],
      ...(candidate ? { replacement: hash(body) } : {}),
      ...changes,
    });
    writeFileSync(file("review"), review);
    if (approved) writeFileSync(file("approval"), hash(review));
    return open();
  }
  return {
    home,
    initial,
    rows,
    open,
    apply,
    snapshot,
    close: () => rmSync(home, { recursive: true, force: true }),
  };
}
it("activates a complete replacement and enforces confirmed exclusions after restart and rollback @smoke", () => {
  const f = fixture();
  try {
    const first = f.snapshot().snapshot,
      rows = f.rows();
    const base = rows.find((r) => r.kind === "base" && r.defence)!;
    if (base.kind !== "base") throw Error();
    base.defence = "Updated";
    const next = f.apply({}, rows);
    expect(next.book.bases[0]?.defence).toBe("Updated");
    expect(next.pool.revision).not.toBe(f.initial.pool.revision);
    expect(f.open().pool.revision).toBe(next.pool.revision);
    const regal = rows.find(
      (r) => r.kind === "currency" && r.name === "Regal Orb",
    )!;
    const removed = f.apply({
      remove: [
        { id: regal.id, reason: "deprecated" },
        { id: base.id, reason: "removed" },
      ],
    });
    expect(removed.book.bases.some((b) => b.name === base.name)).toBe(false);
    expect(removed.pool.bases.some((b) => b.name === base.name)).toBe(false);
    const rolled = f.apply({ rollback: first });
    expect(rolled.status).toBe("Rolled back");
    for (const active of [removed, rolled, f.open()]) {
      expect(active.currencies.has(regal.id)).toBe(false);
      expect(
        active.actions.some((a) => a.inputs.some((i) => i.id === regal.id)),
      ).toBe(false);
      expect(
        active.strategies
          .flatMap((s) => s.rules)
          .some((r) => r.action && active.retired.has(r.action)),
      ).toBe(false);
      expect(
        active.recipes
          .flatMap((r) => r.steps)
          .flatMap((s) => s.ids?.flat() ?? [])
          .includes(regal.id),
      ).toBe(false);
      expect(active.blockedBases.has(base.category + ":" + base.name)).toBe(
        true,
      );
      const item = parseItem(route.pair);
      if (item.status !== "Item") throw Error();
      const ctx = {
        ...resolveContext(release, release, active.pool.revision, item),
        unavailable: [...active.blocked],
      };
      const result = guide(item, analyse(item, active.book), ctx);
      expect(result.next).toBeNull();
      expect(result.actions.some((a) => a.id === "regal")).toBe(false);
      expect(result.actions.length).toBeGreaterThan(0);
    }
  } finally {
    f.close();
  }
});
it("quarantines partial, duplicate, dangling, cyclic and unapproved imports atomically @smoke", () => {
  const f = fixture();
  try {
    const rows = f.rows(),
      first = rows[0]!,
      all = rows.slice(1);
    const changed = { ...first, requires: ["missing"] };
    for (const candidate of [
      all,
      [...rows, first],
      [changed, ...all],
      [{ ...first, requires: [first.id] }, ...all],
    ]) {
      expect(f.apply({}, candidate).status).toMatch(/Quarantined/);
      expect(f.open().pool.revision).toBe(f.initial.pool.revision);
    }
    for (const change of [
      { permission: "redistribute" },
      { verified: false },
      { build: "old" },
      { parent: "0".repeat(64) },
    ]) {
      expect(f.apply(change, rows).status).toBe("Quarantined review");
    }
    expect(f.apply({}, rows, false).status).toBe("Quarantined review");
  } finally {
    f.close();
  }
});
it("keeps removals and their dependent exclusions even if a replacement fails @smoke", () => {
  const f = fixture();
  try {
    const prior = f.snapshot().snapshot;
    const rows = f.rows();
    const mod = rows.find(
      (r) => r.kind === "modifier" && r.tier && r.definition,
    )!;
    const dependent = rows.find((r) => r.kind === "currency")!;
    dependent.requires = [mod.id];
    expect(f.apply({}, rows).status).toBe("Activated");
    const result = f.apply(
      { remove: [{ id: mod.id, reason: "removed" }] },
      rows.slice(1),
    );
    expect(result.status).toMatch(/Quarantined/);
    expect(f.open().retired.has(dependent.id)).toBe(true);
    expect(result.pool.mods.length).toBe(reference.mods.length - 1);
    expect(result.book.mods.length).toBe(catalogue.mods.length - 1);
    expect(result.book.bases).toEqual(catalogue.bases);
    expect(f.apply({ rollback: prior }).status).toMatch(/Quarantined/);
    expect(f.open().retired.has(dependent.id)).toBe(true);
  } finally {
    f.close();
  }
});

it("cascades tag retirement without losing unrelated facts", () => {
  const rows = seed(catalogue, reference, currencies);
  const active = resolveKnowledge(
    rows,
    new Set(["tag:speed"]),
    reference,
    "test",
  );
  expect(active.book.mods.some((m) => m.tags.includes("speed"))).toBe(false);
  expect(active.pool.mods.some((m) => m.tags.includes("speed"))).toBe(false);
  expect(active.book.mods.length).toBeGreaterThan(0);
  expect(active.currencies).toEqual(currencies);
});

it("activates a new action and manual price then retires it without touching history @smoke", async () => {
  const f = fixture();
  const db = await openStorage(
    join(f.home, "history.sqlite"),
    resolve("dist/storage-worker.js"),
  );
  try {
    const rows = f.rows();
    const id = "action:fixture";
    rows.push(
      { kind: "currency", id: "moon", name: "Moon Coin", requires: [] },
      { kind: "currency", id: "dust", name: "Dawn Dust", requires: [] },
      {
        id,
        kind: "action",
        name: "Dawn Rite",
        from: "Normal",
        requires: [],
        costs: ["dust", "dust"],
        conditions: { level: 1, categories: [], tags: [] },
        effects: [
          { op: "rarity", value: "Magic" },
          { op: "add", value: 0 },
        ],
      },
    );
    expect(f.apply({}, rows).status).toBe("Activated");
    const active = f.open();
    expect(
      active.actions.find((a) => a.id === id)?.inputs.map((i) => i.name),
    ).toEqual(["Dawn Dust", "Dawn Dust"]);
    const scope = {
      league: release.league,
      patch: release.patch,
      unit: "Ex" as const,
    };
    const market = marketBook(db, release, active);
    await market.save(scope, null, {
      kind: "rates",
      raw: "Dawn Dust,3,Ex",
      source: "manual",
    });
    expect((await market.read(scope, null)).costs["Dawn Dust"]).toBe(3);
    const account = { ...scope, accounting: "moon", display: "dust" };
    await market.save(scope, null, {
      kind: "rates",
      raw: "Moon Coin,1.5,Ex",
      source: "manual",
    });
    expect((await market.read(account, null)).costs["Dawn Dust"]).toBe(2);
    const pin = { name: "Fixture", level: 80, id: "fixture", mods: [] };
    await market.save(account, pin, {
      kind: "item",
      id: pin.id,
      type: "As-is",
      value: "5",
      currency: "dust",
      note: "",
    });
    const data = await market.read(account, pin);
    expect(data.values["As-is"]).toBe(10);
    expect(PriceDisplay.from(data).format(10)).toBe("5 Dawn Dust");
    expect(
      capturedAmount(
        { ...account, at: Date.now(), rates: [], ledger: data.ledger! },
        5,
        "Dawn Dust",
        "moon",
      ),
    ).toBe(10);
    const scan = inspectText(route.pair, {
      active,
      game: release,
      scope: account,
    });
    if (scan.status !== "Item") throw Error("fixture");
    const result = priceInspection(scan.inspection, {
      market: data,
      source: "paste",
      scanId: 1,
      session: null,
      newScan: true,
      profiles,
      now: Date.now(),
    });
    expect(result.candidate.policy.investment).toBe(100);
    expect(result.candidate.costs["Dawn Dust"]).toBe(2);
    const fixture = marketBook(db, release, active, (s) =>
      Promise.resolve({
        ...s,
        at: Date.now(),
        pairs: [["dust", "moon", 10, 20] as import("../src/conversion").Pair],
      }),
    );
    const other = await fixture.read({ ...account, league: "Fixture" }, null);
    expect(other.conversions["Dawn Dust"]).toMatchObject({
      amount: 2,
      route: ["dust", "moon"],
      trusted: true,
      liquidity: 10,
    });
    const costs = {
      costs: other.costs,
      conversions: other.conversions,
      quotes: [],
      staleCosts: [],
      stale: false,
    };
    expect(
      quote(["Dawn Dust", "Dawn Dust"], costs, ["dust", "dust"]).cost,
    ).toBe(4);
    expect(
      quote(
        Array<string>(11).fill("Dawn Dust"),
        costs,
        Array<string>(11).fill("dust"),
      ).cost,
    ).toBeNull();
    await market.save(account, null, {
      kind: "rates",
      raw: "Dawn Dust,2,Moon Coin",
      source: "manual",
    });
    expect(
      (await market.read(account, null)).conversions["Dawn Dust"]?.route,
    ).toEqual(["dust", "moon"]);
    f.apply({ remove: [{ id, reason: "deprecated" }] });
    expect(f.open().actions.some((a) => a.id === id)).toBe(false);
    expect(await db.rates(scope.league, scope.patch)).toHaveLength(3);
  } finally {
    await db.close();
    f.close();
  }
});

it("restores approved strategy thresholds and withdrawn actions on restart @smoke", () => {
  const f = fixture();
  try {
    const rows = f.rows();
    const strategy = rows.find((r) => r.kind === "strategy")!;
    strategy.goals.find((g) => g.id === "speed")!.minimum = 32;
    expect(f.apply({}, rows).status).toBe("Activated");
    f.apply({ remove: [{ id: "action:regal", reason: "deprecated" }] });
    const active = f.open();
    expect(active.strategy?.goals.find((g) => g.id === "speed")?.minimum).toBe(
      32,
    );
    expect(
      active.recipes.find((r) => r.id === "S-REGAL-SIDE")?.steps[0]?.blocked,
    ).toMatch(/unavailable/);
  } finally {
    f.close();
  }
});

import { buildSamples } from "./buildSamples";
import { buildFit } from "../src/buildKnowledge";
import { resolvePool } from "../src/pools";
it("recomputes build targets after approved refresh, nerf, exclusion and restart @smoke", () => {
  const f = fixture();
  try {
    const item = parseItem(route.pair);
    if (item.status !== "Item") throw Error();
    const weights = () => {
      const active = f.open();
      return buildFit(
        active.builds,
        resolvePool([active.pool], item, release),
        resolveContext(release, release, active.pool.revision, item),
      ).targets.map((t) => t.weight);
    };
    expect(weights()).toEqual([]);
    const rows: Entity[] = [...f.rows(), ...buildSamples()];
    expect(f.apply({}, rows).status).toBe("Activated");
    expect(weights()).toEqual([5]);
    const build = rows.find((r) => r.kind === "build")!;
    build.viability = { state: "nerfed", factor: 0.5 };
    expect(f.apply({}, rows).status).toBe("Activated");
    expect(weights()).toEqual([3]);
    f.apply({ remove: [{ id: "interaction:echo", reason: "deprecated" }] });
    expect(weights()).toEqual([1]);
    const other = rows.find((r) => r.id === "build:plain");
    if (other?.kind !== "build") throw Error();
    other.viability = { state: "ignored" };
    expect(f.apply({}, rows).status).toBe("Activated");
    expect(weights()).toEqual([]);
  } finally {
    f.close();
  }
});

import { inspectText, sessionCommand } from "../src/framework";
import { legalPrograms } from "../src/actionPools";
import { techniques } from "../src/techniques";
import { pinItem } from "../src/market";
import { plans } from "../src/returnPlans";
import { preview, previewActions } from "../src/preview";
it.each(["base", "variant", "input", "family"] as const)(
  "preserves independent siblings after withdrawing %s and reopening @smoke",
  (kind) => {
    const f = fixture();
    try {
      const rows = f.rows();
      const variant = rows.find((x) => x.id === "action:chaos:Perfect");
      const other = rows.find((x) => x.id === "action:chaos:Greater");
      if (variant?.kind !== "action" || other?.kind !== "action") throw Error();
      const original = variant.name;
      variant.name = "New title";
      other.name = original;
      expect(f.apply({}, rows).status).toBe("Activated");
      const base = "action:chaos";
      const ids =
        kind === "family"
          ? [base, variant.id, other.id]
          : [
              kind === "input"
                ? variant.costs[0]!
                : kind === "base"
                  ? base
                  : variant.id,
            ];
      const fresh = f.apply({
        remove: ids.map((id) => ({ id, reason: "removed" })),
      });
      const scan = parseItem(route.hit);
      if (scan.status !== "Item") throw Error();
      for (const a of [fresh, f.open()]) {
        const view = {
          ...resolvePool([a.pool], scan, release),
          actions: a.actions,
          retired: [...a.retired],
          techniques:
            a.acquisition.classes.get(scan.category)?.techniques ?? [],
          resources: [...a.resources.values()],
        };
        const list = previewActions(view).map((x) => x.id);
        expect(list.includes("chaos")).toBe(
          kind === "input" || kind === "variant",
        );
        expect(list.includes("chaos:Greater")).toBe(kind !== "family");
        expect(list.includes("chaos:Perfect")).toBe(kind === "base");
        const p = preview(view, "chaos", { variant: "Perfect", remove: 2 });
        expect(p.choices).toHaveLength(kind === "base" ? 5 : 0);
        expect(p.choices).toEqual(
          preview(view, variant.id, { remove: 2 }).choices,
        );
      }
    } finally {
      f.close();
    }
  },
);
import { expand, startTree } from "../src/simulation";
import { matchRecipes } from "../src/recipes";
import { echoName } from "../src/sessions";
const scope92 = {
  patch: release.patch,
  league: release.league,
  unit: "Ex" as const,
};
function inspect92(active: ReturnType<typeof loadKnowledge>, text: string) {
  const scan = inspectText(text, { active, game: release, scope: scope92 });
  if (scan.status !== "Item") throw Error(scan.status);
  return scan.inspection;
}
it("loads a two-slot fictional equipment class with reviewed class and action references @smoke", () => {
  const f = fixture();
  try {
    const rows = f.rows();
    const id = "class:mantle";
    const base = rows.find(
      (r) => r.kind === "base" && r.name === "Rough Greaves",
    );
    if (base?.kind !== "base") throw Error("fixture");
    rows.push(
      {
        id,
        kind: "class",
        name: "Mantles",
        grammar: "equipment",
        rareSlots: 2,
        requires: [],
      },
      { ...base, id: "base:mantle", name: "Frost Mantle", category: id },
    );
    for (const row of rows) {
      if (row.kind === "modifier" && row.definition?.classes.includes("Boots"))
        row.definition.classes.push(id);
      if (row.kind === "action" && row.id === "action:regal")
        row.conditions.categories = [id];
    }
    const text = route.pair
      .replace("Class: Boots", "Class: Mantles")
      .replace("Rough Greaves", "Frost Mantle");
    expect(parseItem(text).status).toBe("Unsupported");
    const active = f.apply({}, rows);
    expect(active.status).toBe("Activated");
    const scan = inspect92(active, text);
    expect(scan.scan).toMatchObject({
      baseId: "base:mantle",
      classId: id,
      rareSlots: 2,
    });
    expect(scan.item.summary.lines.every((m) => !!m.group)).toBe(true);
    expect(scan.item.pool.input?.rareSlots).toBe(2);
    expect(
      legalPrograms(scan.item.pool).some(
        (a) => a.program.id === "action:regal",
      ),
    ).toBe(true);
    expect(
      legalPrograms(inspect92(active, route.pair).item.pool).some(
        (a) => a.program.id === "action:regal",
      ),
    ).toBe(false);
    const rare = inspect92(
      active,
      route.hit
        .replace("Class: Boots", "Class: Mantles")
        .replace("Rough Greaves", "Frost Mantle"),
    );
    expect(rare.item.summary.open?.Prefix).toBe(0);
    for (const bad of [{ grammar: "unverified" }, { rareSlots: 5 }])
      expect(
        f.apply(
          {},
          rows.map((r) => (r.id === id ? { ...r, ...bad } : r)) as Entity[],
        ).status,
      ).toMatch(/Quarantined/);
    const ambiguous = structuredClone(rows);
    for (const r of ambiguous) {
      if (r.kind === "class" && r.id === id) r.label = "Drapes";
      if (r.kind === "action" && r.id === "action:regal")
        r.conditions.categories = ["Drapes"];
    }
    expect(f.apply({}, ambiguous).status).toMatch(/Quarantined/);
    const removed = f.apply({ remove: [{ id, reason: "removed" }] });
    expect(parseItem(text, removed.acquisition).status).toBe("Unsupported");
    expect(removed.retired.has("base:mantle")).toBe(true);
  } finally {
    f.close();
  }
});
it("keeps labels separate from base identity, costs and action eligibility @smoke", async () => {
  const f = fixture();
  const db = await openStorage(
    join(f.home, "rates.sqlite"),
    resolve("dist/storage-worker.js"),
  );
  try {
    const rows = f.rows();
    const orb = rows.find(
        (r) => r.kind === "currency" && r.name === "Regal Orb",
      ),
      base = rows.find((r) => r.kind === "base" && r.name === "Rough Greaves");
    if (orb?.kind !== "currency" || base?.kind !== "base")
      throw Error("fixture");
    const before = inspect92(f.initial, route.pair);
    const market = marketBook(db, release, f.initial);
    await market.save(scope92, null, {
      kind: "rates",
      raw: "Regal Orb,2,Ex",
      source: "manual",
    });
    orb.label = "Crown Token";
    base.label = "Stone Treads";
    const active = f.apply({}, rows);
    expect(active.status).toBe("Activated");
    const scan = inspect92(
      active,
      route.pair.replace("Rough Greaves", base.label),
    );
    expect(active.pool.revision).toBe(f.initial.pool.revision);
    expect(active.bundledEvidence).toBe(true);
    expect(scan.item.summary.base).toBe(base.label);
    expect(pinItem(scan.scan).id).toBe(pinItem(before.scan).id);
    const prices = marketBook(db, release, active);
    const read = await prices.read(scope92, null);
    expect(read.costs[orb.name]).toBe(2);
    const advice = techniques(scan.scan, scan.item.pool, {
      costs: read.costs,
      quotes: [],
      staleCosts: [],
      stale: false,
    });
    expect(
      advice.rows.find((o) => o.actionId === "action:regal"),
    ).toMatchObject({ label: orb.label, cost: 2, inputs: [{ id: orb.id }] });
    await prices.save(scope92, null, {
      kind: "rates",
      raw: "Crown Token,4,Ex",
      source: "manual",
    });
    expect((await prices.read(scope92, null)).costs[orb.name]).toBe(4);
    expect(
      f.apply(
        {},
        rows.map((r) => (r === orb ? { ...orb, label: "Exalted Orb" } : r)),
      ).status,
    ).toMatch(/Quarantined/);
    expect(
      f.apply(
        {},
        rows.map((r) => (r === base ? { ...base, name: "Different base" } : r)),
      ).status,
    ).toMatch(/Quarantined/);
    expect(
      f.apply(
        {},
        rows.map((r) =>
          r === base ? { ...base, category: "class:missing" } : r,
        ),
      ).status,
    ).toMatch(/Quarantined/);
  } finally {
    await db.close();
    f.close();
  }
});
it("keeps exclusions across failed import and rollback, including specialized consumers @smoke", () => {
  const f = fixture();
  try {
    const rows = f.rows(),
      prior = f.snapshot().snapshot;
    const removed = rows.filter(
      (r) =>
        r.kind === "currency" &&
        [echoName, "Essence of the Body", "Regal Orb"].includes(r.name),
    );
    expect(removed).toHaveLength(3);
    const broken = f.apply(
      { remove: removed.map((r) => ({ id: r.id, reason: "removed" })) },
      rows.slice(1),
    );
    expect(broken.status).toMatch(/Quarantined/);
    for (const active of [broken, f.apply({ rollback: prior }), f.open()]) {
      const scan = inspect92(active, route.pair),
        view = scan.item.pool;
      const advice = techniques(scan.scan, view, {
        costs: {},
        quotes: [],
        stale: false,
        staleCosts: [],
      });
      expect(
        advice.rows.some((r) => r.inputs.some((i) => active.retired.has(i.id))),
      ).toBe(false);
      expect(
        advice.rows.some((r) => r.name === "Greater Essence of the Body"),
      ).toBe(true);
      expect(
        matchRecipes(view, advice)
          .flatMap((m) => m.options)
          .some((o) => o.inputs.some((i) => active.retired.has(i.id))),
      ).toBe(false);
      expect(preview(view, "regal").used).toBe(0);
      const config = {
        view,
        prices: {},
        goal: "IncreasedLife",
        floor: 0,
        limit: 10,
        uncertain: [],
      };
      expect(
        expand(config, startTree(config)).actions.some((a) =>
          a.inputs.some((i) => active.blocked.has(i)),
        ),
      ).toBe(false);
      expect(plans(view).some((p) => active.blocked.has(p.name))).toBe(false);
      expect(() =>
        sessionCommand(
          { op: "reveal", echo: true, cost: 2 },
          active,
          null,
          undefined,
        ),
      ).toThrow(/Retired/);
    }
  } finally {
    f.close();
  }
});

it("rejects repurposed tier-only IDs and excludes retired outcome groups @smoke", () => {
  const f = fixture();
  try {
    const rows = f.rows();
    const seed = rows.find(
      (r) => r.kind === "modifier" && r.tier?.group === "IncreasedLife",
    );
    if (seed?.kind !== "modifier" || !seed.tier) throw Error("fixture");
    const tier = { ...seed.tier, name: "Fictional", id: "fixture-tier" };
    const added: Entity = {
      kind: "modifier",
      id: "mod:fixture",
      requires: [],
      tier,
    };
    rows.push(added);
    expect(f.apply({}, rows).status).toBe("Activated");
    for (const update of [
      { group: "IncreasedMana" },
      { side: "Suffix" as const },
    ]) {
      expect(
        f.apply(
          {},
          rows.map((r) =>
            r === added ? { ...added, tier: { ...tier, ...update } } : r,
          ),
        ).status,
      ).toMatch(/Quarantined/);
    }
    const remove = rows
      .filter((r) => r.kind === "modifier" && r.tier?.group === "IncreasedLife")
      .map((r) => ({ id: r.id, reason: "deprecated" }));
    const active = f.apply({ remove });
    const {
      item: { pool: view },
      scan,
    } = inspect92(active, route.pair);
    expect(view.input).toBeTruthy();
    const config = {
      view,
      goal: "IncreasedLife",
      floor: 0,
      limit: 10,
      prices: {},
      uncertain: [],
    };
    expect(
      expand(config, startTree(config)).actions.some((a) =>
        a.essence?.targets.includes(config.goal),
      ),
    ).toBe(false);
    expect(plans(view).some((p) => p.group === config.goal)).toBe(false);
    const advice = techniques(scan, view, {
      costs: {},
      quotes: [],
      stale: false,
      staleCosts: [],
    });
    expect(advice.rows.some((r) => r.name === "Essence of the Body")).toBe(
      false,
    );
    expect(advice.rows.some((r) => r.actionId === "action:regal")).toBe(true);
  } finally {
    f.close();
  }
});

it("drops retired records from a full inventory without reviving dependent actions @smoke", () => {
  const f = fixture();
  try {
    const rows = f.rows(),
      orb = rows.find((r) => r.kind === "currency" && r.name === "Regal Orb")!,
      base = rows.find((r) => r.kind === "base" && r.name === "Rough Greaves")!;
    const keep = rows.filter((r) => r !== orb && r !== base);
    expect(f.apply({}, keep).status).toMatch(/Quarantined/);
    const active = f.apply(
      { remove: [orb, base].map((r) => ({ id: r.id, reason: "removed" })) },
      keep,
    );
    expect(active.status).toBe("Activated");
    expect(f.rows().some((r) => r.id === orb.id || r.id === base.id)).toBe(
      false,
    );
    for (const a of [active, f.open()]) {
      expect(a.actions.some((x) => x.inputs.some((i) => i.id === orb.id))).toBe(
        false,
      );
      expect(a.blocked.has("Regal Orb")).toBe(true);
      expect(a.blockedBases.has("Boots:Rough Greaves")).toBe(true);
    }
  } finally {
    f.close();
  }
});

it("applies an approved delta without treating omissions as retirement @smoke", () => {
  const f = fixture();
  try {
    const original = f.rows();
    const delta = JSON.stringify([
      { id: "fixture:new", name: "New Coin", kind: "currency", requires: [] },
    ]);
    writeFileSync(join(f.home, "knowledge-delta.json"), delta);
    const a = f.apply({ delta: hash(delta) });
    expect(a.status).toBe("Activated");
    expect(a.currencies.get("fixture:new")).toBe("New Coin");
    expect(f.rows()).toHaveLength(original.length + 1);
    expect(f.open().pool.revision).toBe(a.pool.revision);
    expect(f.apply({ delta: hash("wrong") }).status).toMatch(/Quarantined/);
    expect(f.open().pool.revision).toBe(a.pool.revision);
  } finally {
    f.close();
  }
});
