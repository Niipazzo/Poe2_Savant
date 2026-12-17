import { it, expect } from "vitest";
import { analyse } from "../src/catalogue";
import { catalogue } from "../src/definitions";
import { parseItem } from "../src/parser";
import { normal, magic, rare } from "./item-samples";
function inspect(text: string) {
  const item = parseItem(text);
  if (item.status !== "Item") throw new Error("invalid sample");
  return analyse(item, catalogue);
}
const boots = `Item Class: Boots
Rarity: Rare
Quiet Step
Rough Greaves
--------
Item Level: 14
--------
{ Prefix Modifier "Runner's" }
10% increased Movement Speed`;
it("matches the class and base and counts each header only once", () => {
  expect(inspect(normal)).toMatchObject({
    base: "Divine Crown",
    open: { Prefix: 0, Suffix: 0 },
  });
  expect(inspect(magic)).toMatchObject({
    base: "Temple Maul",
    open: { Prefix: 0, Suffix: 0 },
  });
  const ring = inspect(rare);
  expect(ring).toMatchObject({
    base: "Prismatic Ring",
    open: { Prefix: 2, Suffix: 0 },
  });
  expect(ring.eligible).toBeNull();
  const consistent = inspect(rare.replace("124-151", "142-174"));
  expect(consistent.eligible).toContain("Hale");
  expect(consistent.eligible).not.toContain("of the Brute");
  expect(ring.lines[3]).toMatchObject({
    group: "LightRadiusAndManaRegeneration",
    tags: ["resource", "mana"],
  });
});
it("preserves item ranges separately when reference data disagrees", () => {
  expect(inspect(magic).lines[0]).toMatchObject({
    group: "LocalLightningDamage",
    copied: ["1–4", "46–66"],
    conflict: true,
  });
});
it("rules out occupied groups and ineligible levels or bases", () => {
  const known = inspect(boots);
  expect(known.open).toEqual({ Prefix: 2, Suffix: 3 });
  expect(known.eligible).toContain("of the Penguin");
  expect(known.eligible).toContain("Hale");
  expect(known.eligible).not.toContain("Vaporous");
  expect(inspect(boots.replace("14", "13")).eligible).not.toContain(
    "of the Penguin",
  );
  expect(inspect(boots.replace("14", "82")).eligible).not.toContain(
    "Hellion's",
  );
  expect(known.blocked).toContain("MovementVelocity");
});
it("does not promote missing evidence to open slots or known metadata", () => {
  for (const sample of [
    boots.replace("Rough Greaves", "Unknown"),
    boots.replace("Boots", "Helmets"),
    boots + "\n--------\nUnidentified",
    boots + "\n--------\n+42 to Mystery",
  ]) {
    expect(inspect(sample)).toMatchObject({ open: null, eligible: null });
  }
  const unresolved = inspect(boots.replace("Runner's", "Mystery"));
  expect(unresolved.lines[0]?.group).toBeNull();
  expect(unresolved.eligible).toBeNull();
});
it("never recommends candidates on restricted or overfilled items", () => {
  expect(inspect(boots + "\n--------\nMirrored").eligible).toEqual([]);
  expect(
    inspect(rare + '{ Suffix Modifier "Mystery" }\n+3 to Mystery'),
  ).toMatchObject({ open: null, eligible: null });
});
it("rejects orphaned affix headers", () => {
  const orphan = boots + '\n{ Suffix Modifier "of the Penguin" }';
  expect(parseItem(orphan).status).toBe("Invalid");
  expect(parseItem(orphan + "\n--------\nMirrored").status).toBe("Invalid");
});
it("flags duplicate exclusive groups without claiming spare slots", () => {
  const double = inspect(
    boots.replace("14", "20") +
      '\n{ Prefix Modifier "Sprinter\'s" }\n15% increased Movement Speed',
  );
  expect(double).toMatchObject({ open: null, eligible: null });
  expect(double.lines[1]?.conflict).toBe(true);
});
