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
