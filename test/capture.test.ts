import { expect, it } from "vitest";
import { listings, identity } from "../src/capture";
const sample = [
  "Demon Pendant",
  "Gold Amulet",
  "Item Level: 81",
  "Requires: Level: 64",
  "+83 to maximum Energy Shield",
  "Sum: 200",
  "+117% total elemental resistance",
  "~b/o 2 Chaos",
];
const rows = (lines: string[]) =>
  lines.map((text, i) => ({ text, y: i * 23 + 150, confidence: 95 }));
it("separates derived stats and discards clipped listings", () => {
  const [item] = listings(rows([...sample, ...sample.slice(0, -1)]));
  expect(item).toMatchObject({
    amount: 2,
    unit: "Chaos",
    level: 81,
    mods: ["+83 TO MAXIMUM ENERGY SHIELD"],
  });
  expect(listings(rows([...sample, ...sample.slice(0, -1)]))).toHaveLength(1);
});
it("does not stitch prices to previous listings or keep account names", () => {
  expect(
    listings(
      rows([
        ...sample.slice(0, -1),
        "Other Item",
        "Amber Amulet",
        "Item Level: 80",
        "~b/o 3 divine",
      ]),
    ),
  ).toEqual([]);
  expect(listings(rows(["seller#1234", ...sample.slice(1)]))).toEqual([]);
});
it("retains distinct rolls and normalises repeated observations", () => {
  const a = listings(rows(sample))[0]!;
  expect(identity(a)).toBe(identity({ ...a, y: 600 }));
  expect(identity(a)).not.toBe(
    identity({ ...a, mods: ["+84 TO MAXIMUM ENERGY SHIELD"] }),
  );
});
import { openCaptures } from "../src/captureStore";
it("keeps quality and corruption separate from anoint descriptions", () => {
  const [item] = listings(
    rows([
      ...sample.slice(0, 2),
      "Quality (Defence Modifiers): +20%",
      ...sample.slice(2, -1),
      "Corrupted",
      "Sweeping Flame",
      "+10 to Strength",
      "~b/o 10 Divine",
    ]),
  );
  expect(item).toMatchObject({
    quality: "QUALITY (DEFENCE MODIFIERS): +20%",
    corrupted: true,
    mods: ["+83 TO MAXIMUM ENERGY SHIELD"],
    amount: 10,
  });
});
it("groups overlap and preserves simultaneous copies, variants and local edits @smoke", () => {
  const db = openCaptures(":memory:");
  const item = {
    ...listings(rows(sample))[0]!,
    tiers: ["P1"],
    verifiedPrice: true,
    agreement: true,
    age: null,
  };
  const search = {
    shown: 100,
    matched: 353,
    filters: [],
    category: "AMULET",
    sort: null,
    coverage: "visible only" as const,
    resolution: "2560×1440",
  };
  const ctx = { league: "Standard", patch: "", at: 10, rates: [] };
  try {
    expect(db.save(ctx, search, [item, item])).toBe(2);
    expect(
      db.save(ctx, search, [item, { ...item, base: "SOLAR AMULET" }]),
    ).toBe(1);
    expect(db.list()).toHaveLength(3);
    expect(db.list().find((r) => r.id === 1)).toMatchObject({
      seen: 2,
      ambiguous: true,
    });
    expect(() => db.change({ ...item, edit: 1, amount: -42 })).toThrow();
    db.change({ ...item, edit: 1, amount: 7 });
    expect(db.list().find((r) => r.id === 1)).toMatchObject({
      amount: 7,
      reviewed: true,
    });
    expect(db.save(ctx, search, [{ ...item, amount: 7 }])).toBe(0);
    expect(db.list().find((r) => r.id === 1)?.seen).toBe(3);
    expect(db.save(ctx, search, [item])).toBe(0);
    expect(db.list().find((r) => r.id === 2)?.seen).toBe(2);
    db.change({ remove: 1 });
    expect(db.list()).toHaveLength(2);
  } finally {
    db.close();
  }
});

it("rejects a price beyond another item when its level was missed", () => {
  expect(
    listings(
      rows([
        ...sample.slice(0, -1),
        "Other Item",
        "Amber Amulet",
        "+40 to Spirit",
        "~b/o 3 divine",
      ]),
    ),
  ).toEqual([]);
});
