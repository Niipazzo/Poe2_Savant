import { expect, it } from "vitest";
import {
  description,
  joinWrapped,
  parseDescription,
  reviewState,
  groupAsks,
  classify,
  listings,
  identity,
} from "../src/capture";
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
it("reads adjacent mace listings without treating weapon properties as modifiers", () => {
  const weapon = [
    "Demon Shatter",
    "Giant Maul",
    "Quality: +24%",
    "Physical Damage: 581-968",
    "Critical Hit Chance: 5.00%",
    "Attacks per Second: 0.85",
    "Item Level: 82",
    "Adds 31 to 69 Physical Damage",
    "Corrupted",
    "~b/o 50 Divine",
  ];
  const next = [
    "Eagle Bane",
    "Ironwood Greathammer",
    "Quality: +20%",
    ...weapon.slice(3, 6),
    "Item Level: 81",
    "Gain 27 Mana per Enemy Killed",
    "~b/o 45 Divine",
  ];
  const result = listings(rows([...weapon, ...next]));
  expect(result).toMatchObject([
    {
      base: "GIANT MAUL",
      quality: "QUALITY: +24%",
      level: 82,
      amount: 50,
      corrupted: true,
      mods: ["ADDS 31 TO 69 PHYSICAL DAMAGE"],
    },
    {
      base: "IRONWOOD GREATHAMMER",
      level: 81,
      amount: 45,
      mods: ["GAIN 27 MANA PER ENEMY KILLED"],
    },
  ]);
  expect(
    listings(rows([...weapon.slice(0, -1), ...next])).map((x) => x.amount),
  ).toEqual([45]);
});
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
    const uncertain = { ...item, verifiedPrice: false, amount: 42 };
    expect(db.save(ctx, search, [uncertain])).toBe(1);
    expect(db.save(ctx, search, [uncertain])).toBe(0);
    const queue = () => db.list().filter((row) => reviewState(row).pending);
    expect(queue()).toHaveLength(1);
    expect(groupAsks(db.list()).processed).toHaveLength(db.list().length - 1);
    const id = queue()[0]!.id;
    db.change({ ...uncertain, edit: id });
    expect(queue()).toHaveLength(0);
    expect(groupAsks(db.list()).processed).toHaveLength(db.list().length);
    expect(
      db.list().find((row) => row.id === id)?.initialConfidence?.grade,
    ).toBe("Medium");
    db.change({ remove: id });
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
it("accepts corroborated reads, asks about conflicts and drops weak unsupported reads", () => {
  const row = {
    ...listings(rows(sample))[0]!,
    tiers: ["P1"],
    verifiedPrice: true,
    agreement: true,
    age: null,
  };
  expect(classify(row).grade).toBe("High");
  expect(classify({ ...row, verifiedPrice: false }).grade).toBe("Medium");
  expect(classify({ ...row, agreement: false }).grade).toBe("Medium");
  expect(classify({ ...row, confidence: 65 }).grade).toBe("Medium");
  expect(
    classify({ ...row, agreement: false, confidence: 40, verifiedPrice: false })
      .grade,
  ).toBe("Low");
  expect(classify({ ...row, agreement: false, confidence: 40 }).grade).toBe(
    "Medium",
  );
  expect(classify({ ...row, unknown: 1 }).grade).toBe("Medium");
});
it("keeps description numbering out of mods and supports correcting a missing tier", () => {
  const before = {
    quality: null,
    corrupted: null,
    mods: ["+28 TO MAXIMUM ENERGY SHIELD", "+99 TO MAXIMUM ENERGY SHIELD"],
    tiers: [null, null],
  };
  const text = description(before);
  expect(text).not.toContain("?");
  expect(parseDescription(text)).toEqual(before);
  expect(
    parseDescription(
      text.replace("2. ", "2. P1 ") + "\n+42% TO LIGHTNING RESISTANCE",
    ),
  ).toEqual({
    quality: null,
    corrupted: null,
    mods: [...before.mods, "+42% TO LIGHTNING RESISTANCE"],
    tiers: [null, "P1", null],
  });
});
it("keeps comma-separated defence stats and their tier positions on Agony Locket", () => {
  const mod = "25% increased Global Armour, Evasion and Energy Shield";
  const [item] = listings(
    rows([
      "Agony Locket",
      "Gold Amulet",
      "Quality (Defence Modifiers): +20%",
      "Item Level: 80",
      "19% increased Rarity of Items found",
      "+50 to Spirit",
      "+106 to maximum Energy Shield",
      "+3 to Level of all Projectile Skills",
      "+16% to all Elemental Resistances",
      mod,
      "+40% to Cold Resistance",
      "Sum: 244",
      "+88% total Elemental Resistance",
      "~b/o 170 Divine",
    ]),
  );
  expect(item?.mods[5]).toBe(mod.toUpperCase());
  expect(item?.positions[5]).toBe(150 + 9 * 23);
  expect(item?.mods).toHaveLength(7);
  expect(item).toMatchObject({ amount: 170, unit: "Divine", unknown: 0 });
});
it("pairs Soul Beads' single S1 marker with both halves without consuming the next prefix", () => {
  const a = "SKILLS WHICH CAN BE BOOSTED BY ELEMENTAL GROUND SURFACES CAN",
    b = "ALSO BE BOOSTED BY BLOOD GROUND";
  const input = rows([
    "SOUL BEADS",
    "LAPIS AMULET",
    "ITEM LEVEL: 82",
    "+11 TO INTELLIGENCE",
    a,
    b,
    "+89 TO MAXIMUM ENERGY SHIELD",
    "~b/o 3 divine",
  ]);
  const tier = { y: 254, text: "S1", confidence: 94 };
  const joined = joinWrapped(input, [tier]);
  expect(listings(joined)[0]?.mods).toEqual([
    "+11 TO INTELLIGENCE",
    a + " " + b,
    "+89 TO MAXIMUM ENERGY SHIELD",
  ]);
  expect(listings(joined)[0]?.positions[1]).toBe(254);
  expect(joinWrapped(input, [])).toHaveLength(input.length);
});
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { askSignals } from "../src/askSignals";
it("limits protection hints to recent reviewed same-scope asks @smoke", () => {
  const dir = mkdtempSync(join(tmpdir(), "hint-"));
  const file = join(dir, "asks.sqlite");
  const db = openCaptures(file);
  try {
    const item = {
      ...listings(rows(sample))[0]!,
      tiers: ["P1"],
      verifiedPrice: true,
      agreement: true,
      age: null,
    };
    const scope = { base: item.base, league: "Standard", patch: "1.0" };
    db.save(
      { ...scope, at: 1, rates: [] },
      {
        shown: 100,
        matched: 353,
        filters: [],
        category: "AMULET",
        sort: null,
        coverage: "visible only",
        resolution: "2560×1440",
      },
      [item],
    );
    expect(askSignals(file, scope, 2)).toEqual([]);
    db.change({ ...item, edit: 1, amount: 7 });
    expect(askSignals(file, scope, 2).length).toBeGreaterThan(0);
    expect(askSignals(file, { ...scope, patch: "2" }, 2)).toEqual([]);
    expect(askSignals(file, scope, 86400001)).toEqual([]);
  } finally {
    db.close();
    rmSync(dir, { recursive: true });
  }
});
