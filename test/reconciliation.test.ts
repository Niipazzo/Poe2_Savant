import { it, expect } from "vitest";
import { catalogue } from "../src/definitions";
import { seed, resolveKnowledge } from "../src/knowledge";
import { resourceNames } from "../src/resources";
import { names } from "../src/exchangeCatalogue";
import { reference } from "../src/pools";
import { markActive } from "../src/poolTrust";
import { release } from "../src/gameContext";
import { parseItem } from "../src/parser";
import {
  journalReport,
  inspectEquipment,
  type Environment,
} from "../src/equipmentInspection";
import { reconcileScans } from "../packages/framework";
import type { Evidence } from "../src/evidence";

const active = resolveKnowledge(
  seed(catalogue, reference, new Map([...resourceNames, ...names])),
  new Set(),
  reference,
  "reviewed",
);
markActive(active.pool);
const env: Environment = {
  active,
  game: release,
  scope: { league: release.league, patch: release.patch, unit: "Ex" },
};
function item(roll = "16(14-20)", tier = 2, extra = "", header = "Suffix") {
  const result = parseItem(
    [
      "Item Class: Boots",
      "Rarity: Rare",
      "Quiet Step",
      "Rough Greaves",
      "--------",
      extra,
      "Item Level: 80",
      "--------",
      "{ " +
        header +
        ' Modifier "of Convalescence" (Tier: ' +
        tier +
        ") — Life }",
      roll + " Life Regeneration per second",
    ]
      .filter(Boolean)
      .join("\n"),
  );
  if (result.status !== "Item") throw Error("fixture");
  return result;
}
function row(scan = item()): Evidence {
  return { ...journalReport(scan, env), at: 100, notes: ["keep"] };
}
it("projects confirmed advanced ranges into the journal, catalogue and craft pool without mutating imports", () => {
  const original = row();
  expect(original.checks[0]?.state).toBe("Conflict");
  const result = reconcileScans(env, [original]);
  expect(result.updates[0]).toMatchObject({
    facts: [
      {
        status: "Confirmed",
        tier: 2,
        source: "game",
        bounds: [[14, 20]],
        scan: original.id,
      },
    ],
    at: 100,
    notes: ["keep"],
    checks: [{ state: "Verified" }],
    previous: [{ checks: [{ state: "Conflict" }] }],
  });
  const next = { ...env, overlays: result.overlays };
  const inspected = inspectEquipment(item(), next);
  expect(inspected.modifierConflict).toBe(false);
  expect(inspected.item.pool.input?.installed[0]).toMatchObject({
    bounds: [[14, 20]],
    local: {
      status: "Confirmed",
      observations: [{ tier: 2, source: "game", scan: original.id }],
    },
  });
  expect(inspected.context.key).not.toBe(
    inspectEquipment(item(), env).context.key,
  );
  expect(journalReport(item(), env).checks[0]?.state).toBe("Conflict");
  expect(reconcileScans(env, result.updates).updates).toHaveLength(0);
  expect(
    inspectEquipment(item(), {
      ...next,
      game: { ...release, source: "client", build: "99999999" },
    }).modifierConflict,
  ).toBe(true);
});
it("invalidates both prior and incoming observations on contradictory evidence", () => {
  const a = row(),
    b = row(item("17(15-21)"));
  const prior = reconcileScans(env, [a]).updates[0]!;
  for (const newer of [b, row(item("16(14-20)", 3))]) {
    const result = reconcileScans(env, [prior, newer]);
    expect(result.updates.find((x) => x.id === a.id)?.checks[0]?.state).toBe(
      "Conflict",
    );
    expect(
      inspectEquipment(item(), { ...env, overlays: result.overlays }).item.pool
        .input,
    ).toBeNull();
  }
});
it("rejects altered, restricted, ambiguous and out-of-scope evidence", () => {
  const raw = row();
  for (const sample of [
    row(item("25(14-20)")),
    row(item("16")),
    row(item("16(14-20)", 2, "Quality: +20%")),
    row(item("16(14-20)", 2, "", "Desecrated Suffix")),
    { ...raw, scope: { ...raw.scope, league: "other" } },
    { ...raw, text: raw.text + "!" },
  ]) {
    expect(reconcileScans(env, [sample]).overlays.size).toBe(0);
  }
  const t = active.pool.mods.find((m) => m.name === "of Convalescence")!;
  const pool = {
    ...active.pool,
    mods: [...active.pool.mods, { ...t, id: "ambiguous" }],
  };
  markActive(pool);
  expect(
    reconcileScans({ ...env, active: { ...active, pool } }, [raw]).overlays
      .size,
  ).toBe(0);
});
it("corrects displayed rank for a fixed stat only when the exact line matches", () => {
  const scan = parseItem(`Item Class: Boots
Rarity: Rare
Quiet Step
Rough Greaves
--------
Item Level: 80
--------
{ Prefix Modifier "Cheetah's" (Tier: 3) — Speed }
30% increased Movement Speed`);
  if (scan.status !== "Item") throw Error();
  expect(row(scan).checks[0]?.state).toBe("Conflict");
  expect(reconcileScans(env, [row(scan)]).updates[0]?.checks[0]?.state).toBe(
    "Verified",
  );
});
