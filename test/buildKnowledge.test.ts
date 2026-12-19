import { expect, it } from "vitest";
import { buildSamples } from "./buildSamples";
import { release, resolveContext } from "../src/gameContext";
import { catalogue } from "../src/definitions";
import { names } from "../src/exchangeCatalogue";
import { facts, seed, resolveKnowledge } from "../src/knowledge";
import { reference, resolvePool } from "../src/pools";
import { buildFit } from "../src/buildKnowledge";
import { route } from "./item-samples";
import { parseItem } from "../src/parser";
import { blank, targetDefaults } from "../src/craftTargets";
import { preferredGoal } from "../src/simulation";
const initial = seed(catalogue, reference, names);
const sample = () => facts.parse(buildSamples());
it("withdraws staged builds when their budget currency is retired", () => {
  const rows = sample(),
    target = rows.find((x) => x.kind === "build")!;
  const unit = initial.find((x) => x.kind === "currency")!.id;
  target.profile = { stage: "maps", unit, budget: 10 };
  const resolve = (removed: string[]) =>
    resolveKnowledge(
      [...initial, ...rows],
      new Set(removed),
      reference,
      "fixture",
    );
  expect(resolve([]).builds.some((x) => x.build.id === target.id)).toBe(true);
  expect(resolve([unit]).builds.some((x) => x.build.id === target.id)).toBe(
    false,
  );
  target.profile.unit = target.archetype;
  expect(() => resolve([])).toThrow(/budget currency/);
});
function scan(
  rows = sample(),
  removed: string[] = [],
  text = route.pair,
  revision = "fixture",
) {
  const active = resolveKnowledge(
    facts.parse([...initial, ...rows]),
    new Set(removed),
    reference,
    "fixture",
  );
  const item = parseItem(text);
  if (item.status !== "Item") throw Error();
  return buildFit(
    active.builds,
    resolvePool([active.pool], item, release),
    resolveContext(release, release, revision, item),
  );
}
it("scores complete combinations and suggests only the missing group at declared weights", () => {
  const fit = scan();
  expect(fit.matches.map((m) => m.score)).toEqual([8, 2]);
  expect(fit.targets).toEqual([{ group: "IncreasedLife", weight: 5 }]);
  expect(scan(sample(), [], route.start).targets).toEqual([]);
  expect(scan(sample(), [], route.hit).matches[0]?.score).toBe(12);
  const groups = ["IncreasedMana", "IncreasedLife"];
  expect(preferredGoal(groups, [], fit.targets)).toBe("IncreasedLife");
  expect(
    targetDefaults(
      groups,
      "Boots",
      { ...blank, group: "IncreasedMana" },
      fit.targets,
    )[0]?.group,
  ).toBe("IncreasedMana");
  expect(scan(sample(), [], route.pair, "stale").matches).toEqual([]);
});
it("invalidates only affected builds including inherited interactions", () => {
  const rows = sample();
  const interaction = rows.find((r) => r.kind === "interaction")!;
  interaction.valid = false;
  expect(scan(rows).matches.map((m) => m.name)).toEqual(["Plain runner"]);
  expect(scan(rows).targets[0]?.weight).toBe(1);
  const archetype = rows.find((r) => r.kind === "archetype")!;
  archetype.interactions.push(interaction.id);
  expect(scan(rows)).toEqual({ matches: [], targets: [] });
  expect(scan(sample(), ["archetype:runner"]).targets).toEqual([]);
});
it("excludes unverified, ignored and out-of-league facts and never scores popularity", () => {
  const rows = sample();
  const build = rows.find((r) => r.kind === "build")!;
  build.popularity = 0;
  expect(scan(rows).targets).toEqual(scan().targets);
  build.popularity = 1;
  build.evidence = { ...build.evidence, verified: false };
  expect(scan(rows)).toEqual(scan(sample(), [build.id]));
  build.evidence.verified = true;
  build.viability = { state: "ignored" };
  expect(scan(rows)).toEqual(scan(sample(), [build.id]));
  build.viability = { state: "active" };
  build.league = "Previous";
  expect(scan(rows)).toEqual(scan(sample(), [build.id]));
  build.archetype = "interaction:echo";
  expect(() => scan(rows)).toThrow(/archetype reference/);
});

it("changes default ordering while preserving a saved goal and keeping economics independent", () => {
  const groups = ["ColdResistance", "IncreasedLife"];
  const rows = sample();
  const archetype = rows.find((r) => r.kind === "archetype")!;
  const stat = archetype.slots[0]!.preferences[1]!.all[1]!;
  stat.group = "ColdResistance";
  delete stat.minimum;
  const fit = scan(rows);
  expect(preferredGoal(groups, [])).toBe("IncreasedLife");
  expect(preferredGoal(groups, [], fit.targets)).toBe("ColdResistance");
  const pinned = { ...blank, group: "IncreasedLife", label: "Mine" };
  for (const targets of [fit.targets, scan(rows, [archetype.id]).targets]) {
    expect(targetDefaults(groups, "Boots", pinned, targets)[0]).toEqual(pinned);
  }
  const currency = structuredClone(initial.find((r) => r.kind === "currency")!);
  currency.requires.push("build:plain");
  expect(() =>
    scan([...rows, { ...currency, id: "currency:fixture", name: "Fixture" }]),
  ).toThrow(/cannot require build/);
});

it("excludes confirmed zero weights from inherited targets and rejects invalid weights", () => {
  const rows = structuredClone(initial);
  for (const r of rows)
    if (r.kind === "modifier" && r.tier?.group === "IncreasedLife")
      r.tier.weight = { kind: "confirmed", value: 0 };
  const active = resolveKnowledge(
    [...rows, ...sample()],
    new Set(),
    reference,
    "fixture",
  );
  const item = parseItem(route.pair);
  if (item.status !== "Item") throw Error();
  expect(
    buildFit(
      active.builds,
      resolvePool([active.pool], item, release),
      resolveContext(release, release, "fixture", item),
    ).targets,
  ).toEqual([]);
  const r = rows.find(
    (r) => r.kind === "modifier" && r.tier?.group === "IncreasedLife",
  );
  if (r?.kind !== "modifier" || !r.tier) throw Error();
  for (const value of [-1, NaN, Infinity]) {
    r.tier.weight = { kind: "confirmed", value };
    expect(facts.safeParse([r]).success).toBe(false);
  }
});

import { inspectText } from "../src/framework";
it("holds an explicit goal through changes to inherited fit and explains a blocked pin", () => {
  const read = (rows: typeof initial, group?: string) => {
    const active = resolveKnowledge(
      [...initial, ...rows],
      new Set(),
      reference,
      "fixture",
    );
    const result = inspectText(route.pair, {
      active,
      game: release,
      scope: { ...release, unit: "Ex" },
      ...(group ? { personal: { group, label: group } } : {}),
    });
    if (result.status !== "Item") throw Error();
    return result.inspection.item.pool.goals;
  };
  expect(read(sample()).targets[0]?.group).toBe("IncreasedLife");
  for (const data of [sample(), []]) {
    const selected = read(data, "ColdResistance");
    expect(selected.personal?.group).toBe("ColdResistance");
    expect(selected.targets[0]?.group).toBe("ColdResistance");
    expect(selected.reason).toBe("");
  }
  expect(read(sample(), "Gone").reason).toMatch(/unreachable/);
  expect(read(sample(), "Gone").targets).toEqual([]);
});
