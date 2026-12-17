import { it, expect } from "vitest";
import { normal, magic, rare } from "./item-samples";
import { parseItem } from "../src/parser";
it("reads normal crafting bases", () => {
  expect(parseItem(normal)).toMatchObject({
    base: "Divine Crown",
    level: 81,
    rarity: "Normal",
    properties: [
      "Quality: +9% (augmented)",
      "Armour: 174 (augmented)",
      "Energy Shield: 60 (augmented)",
    ],
  });
});
it("uses affix evidence to resolve magic names and roll ranges", () => {
  expect(parseItem(magic)).toMatchObject({
    base: "Temple Maul",
    rarity: "Magic",
    level: 32,
    mods: [
      { type: "Prefix", values: [1, 50], tier: 7 },
      { type: "Suffix", values: [8], tier: 8 },
    ],
  });
});
it("retains implicit and multiline evidence", () => {
  const result = parseItem(rare.replaceAll("\n", "\r\n"));
  expect(result).toMatchObject({
    base: "Prismatic Ring",
    rarity: "Rare",
    level: 79,
    name: "Rune Loop",
    requirements: ["Requires: Level 45"],
  });
  if ("mods" in result)
    expect(result.mods.map((m) => m.type)).toEqual([
      "Implicit",
      "Prefix",
      "Suffix",
      "Suffix",
      "Suffix",
      "Suffix",
    ]);
});
it("preserves unresolved text without guessing affixes", () => {
  expect(parseItem(normal + "--------\n+7 to Mystery")).toMatchObject({
    mods: [{ text: "+7 to Mystery", type: null, values: [7] }],
  });
});
it.each([
  ["", "Invalid"],
  ["Classe d’objet : Anneaux\nRareté : Rare", "Language"],
  [normal.replace("Helmets", "Currency"), "Unsupported"],
  [rare + "\nCorrupted", "Unsupported"],
  [rare.replace("Rare", "Unique"), "Unsupported"],
  [normal.replace("81", "?"), "Invalid"],
])("handles exclusions %#", (text, status) => {
  expect(parseItem(text).status).toBe(status);
});
it("leaves an ambiguous magic base unknown and keeps item restrictions", () => {
  expect(
    parseItem(
      "Item Class: Rings\nRarity: Magic\nStrong Ring\n--------\nItem Level: 35\n--------\n+8 to Strength\nMirrored",
    ),
  ).toMatchObject({
    base: null,
    restrictions: ["Mirrored"],
    mods: [{ type: null, values: [8] }],
  });
});
