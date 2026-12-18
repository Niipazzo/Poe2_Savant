import { discoveries } from "../src/discovery";
import { analyse } from "../src/catalogue";
import { catalogue } from "../src/definitions";
import { it, expect } from "vitest";
import { parseItem } from "../src/parser";
import { reference, fits } from "../src/pools";
import { evaluateEvidence } from "../src/evidence";
const scope = { league: "Test", patch: "1.0" };
const speed =
  '{ Prefix Modifier "Cheetah\'s" (Tier: 2) }\n30% increased Movement Speed';
function boots(lines = speed, level = 80) {
  const item = parseItem(
    "Item Class: Boots\nRarity: Rare\nQuiet Step\nRough Greaves\n--------\nItem Level: " +
      level +
      "\n--------\n" +
      lines,
  );
  if (item.status !== "Item") throw Error("fixture");
  return item;
}
it("promotes a reviewed definition with provenance only in scope", () => {
  const run = (book = reference) => evaluateEvidence(boots(), scope, [book]);
  expect(run().checks[0]?.state).toBe("Verified");
  expect(run().checks[0]?.source).toContain("732031");
  expect(run({ ...reference, source: "untrusted" }).checks[0]?.state).not.toBe(
    "Verified",
  );
  expect(run({ ...reference, revision: "other" }).checks[0]?.state).not.toBe(
    "Verified",
  );
  expect(
    evaluateEvidence({ ...boots(), patch: "0.5.5" }, scope, [reference])
      .checks[0]?.state,
  ).toBe("Pending");
  expect(
    evaluateEvidence(boots(), { ...scope, patch: "" }, [reference]).checks[0]
      ?.state,
  ).toBe("Pending");
});
it("keeps conflicting evidence for known affixes distinct from repeats", () => {
  const run = (lines = speed, level = 80) =>
    evaluateEvidence(boots(lines, level), scope, [reference]);
  expect(run().id).toBe(run().id);
  for (const changed of [
    speed.replace("30%", "34%"),
    speed.replace("Tier: 2", "Tier: 3"),
    speed.replace("30%", "30(29-31)%"),
  ]) {
    const report = run(changed);
    expect(report.id).not.toBe(run().id);
    expect(report.checks[0]?.state).toBe("Conflict");
  }
  expect(run(speed, 64).checks[0]?.state).toBe("Conflict");
  expect(run(speed + "\n" + speed).checks.map((x) => x.state)).toEqual([
    "Conflict",
    "Conflict",
  ]);
});
it("compares entire multiline instances including signed descending decimal ranges", () => {
  const item = boots(
    '{ Prefix Modifier "Example" (Tier: 2) }\n-3.5(-2.5--4) to Life\n34(35-30)% reduced Speed',
  );
  const tier = {
    ...reference.mods[0]!,
    name: "Example",
    lines: ["(-2.5--4) to Life", "(35-30)% reduced Speed"],
    bounds: [
      [-2.5, -4],
      [35, 30],
    ] as [number, number][],
  };
  expect(fits(tier, item.mods)).toBe(true);
  expect(fits(tier, item.mods.slice(1))).toBe(false);
  expect(
    fits(
      tier,
      boots(
        item.itemText.split("--------").at(-1)!.trim().replace("34(", "38("),
      ).mods,
    ),
  ).toBe(false);
});

it("checks ordinary modifiers alongside a desecrated suffix and counts unknown affixes", () => {
  const check = (text: string) =>
    evaluateEvidence(boots(text), scope, [reference]).checks;
  const other =
    '{ Desecrated Suffix Modifier "of Archaeology" (Tier: 1) }\n17(15-18)% increased Rarity of Items found';
  expect(
    check(speed.replace("Tier: 2", "Tier: 3") + "\n" + other).map(
      (c) => c.state,
    ),
  ).toEqual(["Conflict", "Pending"]);
  const extra = '{ Prefix Modifier "Novel" (Tier: 1) }\n+12 to Novelty';
  const item = boots(speed + "\n" + extra);
  expect(
    evaluateEvidence({ ...item, rarity: "Magic" }, scope, [
      reference,
    ]).checks.map((c) => c.state),
  ).toEqual(["Conflict", "Conflict"]);
});
it("flags a known affix on an ineligible base", () => {
  const book = {
    ...reference,
    bases: [{ name: "Rough Greaves", category: "Boots", tags: ["other"] }],
  };
  expect(evaluateEvidence(boots(), scope, [book]).checks[0]?.reason).toContain(
    "Ineligible",
  );
});

it("automatically accepts developer game observations without changing trusted rules", () => {
  const unknown = boots(
    '{ Prefix Modifier "Novel" (Tier: 3) }\n+27(20-30) to Mystery',
  );
  const trusted = (item: typeof unknown) =>
    evaluateEvidence(item, scope, [reference], true);
  expect(trusted(unknown).checks[0]?.state).toBe("Learned");
  expect(evaluateEvidence(unknown, scope, [reference]).checks[0]?.state).toBe(
    "Pending",
  );
  expect(
    trusted(boots(speed.replace("Tier: 2", "Tier: 3"))).checks[0]?.state,
  ).toBe("Conflict");
  expect(
    trusted(boots(" +18% to Fire Resistance (rune)\n" + speed)).checks,
  ).toHaveLength(1);
  expect(trusted({ ...unknown, patch: "other" }).checks[0]?.state).toBe(
    "Pending",
  );
  expect(
    trusted(
      boots('{ Prefix Modifier "Novel" (Tier: 3) }\n+37(20-30) to Mystery'),
    ).checks[0]?.state,
  ).toBe("Conflict");
  expect(
    trusted(
      boots(
        '{ Desecrated Suffix Modifier "of Archaeology" (Tier: 1) }\n17(15-18)% increased Rarity of Items found',
      ),
    ).checks[0]?.state,
  ).toBe("Learned");
});

it("verifies the definition independently from unconfirmed displayed rank", () => {
  const sample = boots(
    speed
      .replace("Cheetah's", "Runner's")
      .replace("30%", "10%")
      .replace("Tier: 2", "Tier: 6"),
  );
  const result = evaluateEvidence(sample, scope, [reference], true);
  expect(result.checks[0]).toMatchObject({
    state: "Verified",
    definition: "MovementVelocity1",
  });
  expect(result.checks[0]?.reason).toContain("T6 observed");
  expect(
    evaluateEvidence(
      sample,
      scope,
      [{ ...reference, source: "unapproved" }],
      true,
    ).checks[0]?.state,
  ).toBe("Learned");
});
it("withholds verification for a lookalike export without its expected content", () => {
  const forged = {
    ...reference,
    revision: "732031fad4a21147c6f15c3d18cb553a32c1d537",
    source:
      "https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/732031fad4a21147c6f15c3d18cb553a32c1d537/src/Data",
  };
  expect(evaluateEvidence(boots(), scope, [forged]).checks[0]?.state).not.toBe(
    "Verified",
  );
});

it("skips activated PoB modifiers outside the starter catalogue and keeps missing affixes", () => {
  const revision = "a".repeat(40);
  const updated = {
    ...reference,
    activated: true as const,
    revision,
    source:
      "https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/" +
      revision +
      "/src/Data",
  };
  const item = boots(
    speed + '\n{ Suffix Modifier "of Mystery" (Tier: 1) }\n+10 to Mystery',
  );
  const summary = analyse(item, catalogue);
  summary.lines = [];
  const { checks } = evaluateEvidence(item, scope, [updated]);
  expect(checks.map((c) => c.state)).toEqual(["Verified", "Pending"]);
  expect(discoveries(item, summary, 123, checks).map((r) => r.line)).toEqual([
    1,
  ]);
});
