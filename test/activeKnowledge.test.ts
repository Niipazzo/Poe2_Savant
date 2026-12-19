import { openStorage } from "../src/storage";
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
    f.apply({ remove: [{ id, reason: "deprecated" }] });
    expect(f.open().actions.some((a) => a.id === id)).toBe(false);
    expect(await db.rates(scope.league, scope.patch)).toHaveLength(1);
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
