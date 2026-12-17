import { it, expect } from "vitest";
import { resolvePool, reference, weight, selectPool } from "../src/pools";
import { parseItem } from "../src/parser";
function boots(level: number) {
  const item = parseItem(
    "Item Class: Boots\nRarity: Rare\nQuiet Step\nRough Greaves\n--------\nItem Level: " +
      level +
      '\n--------\n{ Suffix Modifier "of the Walrus" }\n+30(26-30)% to Cold Resistance',
  );
  if (item.status !== "Item") throw Error("fixture");
  return item;
}
const scope = { patch: "1.0", league: "Test" };
it("isolates patch, league, and conflicting scopes", () => {
  const book = { ...reference, league: "Test" };
  expect(selectPool([book], scope)).toBe(book);
  expect(selectPool([book], { ...scope, patch: "" })).toBeUndefined();
  expect(selectPool([book], { ...scope, league: "Other" })).toBeUndefined();
  expect(
    resolvePool([book], { ...boots(65), patch: "0.5.5" }, scope).rows,
  ).toEqual([]);
});
it("checks independent boot boundaries, occupied groups and locked items", () => {
  const at = (n: number) =>
    resolvePool([reference], boots(n), scope).rows.map((r) => r.id);
  expect(at(64)).not.toContain("MovementVelocity5");
  expect(at(65)).toContain("MovementVelocity5");
  expect(at(81)).not.toContain("MovementVelocity6");
  expect(at(82)).toContain("MovementVelocity6");
  expect(
    resolvePool([reference], boots(65), scope).rows.some(
      (x) => x.group === "ColdResistance",
    ),
  ).toBe(false);
  expect(
    resolvePool(
      [reference],
      { ...boots(65), restrictions: ["Mirrored"] },
      scope,
    ).rows,
  ).toEqual([]);
});
it("separates zero, unknown and estimated weights", () => {
  expect(weight({ kind: "confirmed", value: 0 })).toBe("Confirmed · 0");
  expect(weight({ kind: "unknown" })).toBe("Unknown");
  expect(
    weight({
      kind: "estimated",
      value: 75,
      samples: 200,
      method: "sample",
      interval: [55, 95],
    }),
  ).toContain("Estimated");
});

it("uses the first matching tag, blocks confirmed zero, and keeps unknown distinct", () => {
  const b = boots(65);
  const tier = reference.mods.find((m) => m.id === "MovementVelocity5")!;
  const excluded = {
    ...tier,
    rules: [
      ["boots", false],
      ["boots", true],
    ] as [string, boolean][],
  };
  const zero = { ...tier, weight: { kind: "confirmed" as const, value: 0 } };
  for (const mod of [excluded, zero]) {
    const pool = {
      ...reference,
      mods: [...reference.mods.filter((x) => x.id !== tier.id), mod],
    };
    expect(
      resolvePool([pool], b, scope).rows.some((x) => x.id === tier.id),
    ).toBe(false);
  }
  expect(
    resolvePool([reference], b, scope).rows.find((x) => x.id === tier.id)
      ?.weight.kind,
  ).toBe("unknown");
});
it("does not turn a conflicting observation into a tier boundary", () => {
  const b = boots(65);
  b.mods[0]!.values = [99];
  expect(resolvePool([reference], b, scope).rows).toEqual([]);
  expect(
    reference.mods.find((m) => m.name === "of the Walrus")?.bounds,
  ).toEqual([[26, 30]]);
});

it("rejects contradictory stat descriptions or copied ranges", () => {
  for (const text of [
    "+30(20-40)% to Cold Resistance",
    "+30% to Fire Resistance",
  ]) {
    const item = boots(65);
    item.mods[0]!.text = text;
    expect(resolvePool([reference], item, scope).rows).toEqual([]);
  }
});
it("coalesces equivalent base variants but rejects ambiguous tag sets", () => {
  const base = reference.bases.find((b) => b.name === "Rough Greaves")!;
  expect(
    resolvePool([{ ...reference, bases: [base, base] }], boots(65), scope).rows
      .length,
  ).toBeGreaterThan(0);
  expect(
    resolvePool(
      [{ ...reference, bases: [base, { ...base, tags: ["boots", "other"] }] }],
      boots(65),
      scope,
    ).rows,
  ).toEqual([]);
});
