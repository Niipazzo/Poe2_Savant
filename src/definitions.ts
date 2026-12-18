import type { Knowledge } from "./records";
import type { openStorage } from "./storage";

// Curated facts only. See docs/catalogue.md for scope, attribution and revision policy.
const source =
  "https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/732031fad4a21147c6f15c3d18cb553a32c1d537/src/Data";
export const revision = "savant:equipment:3:";
const provenance = {
  revision,
  checked: "2026-12-17",
  patch: "unknown",
  confidence: "reference",
  reuse: "Savant factual summary only",
  validation: "cross-checked against source snapshot",
};
function boots(defence: string, names: string, suffix = "") {
  return names
    .split(",")
    .map((label) => ({ category: "Boots", name: label + suffix, defence }));
}
const bases = [
  { category: "Rings", name: "Prismatic Ring", defence: "Jewellery" },
  {
    category: "Helmets",
    name: "Divine Crown",
    defence: "Armour/Energy Shield",
  },
  { category: "Two Hand Maces", name: "Temple Maul", defence: "Weapon" },
  ...boots(
    "Armour",
    "Rough,Iron,Bronze,Trimmed,Stone,Reefsteel,Monument,Totemic,Plated,Lionheart,Elegant,Carved,Bulwark,Ornate,Vaal,Tasalian",
    " Greaves",
  ),
  ...boots(
    "Armour/Energy Shield",
    "Padded,Secured,Pelt,Weaver,Gilt,Pious,Adherent,Bound,Shamanistic,Faithful,Apostle,Warlock,Cryptic,Ancient",
    " Leggings",
  ),
  ...boots(
    "Armour/Evasion",
    "Mail,Braced,Stacked,Covered,Flexile,Bold,Soldiering,Goldwork,Bastion,Veteran,Noble,Fortress,Blacksteel",
    " Sabatons",
  ),
  ...boots(
    "Evasion",
    "Rawhide,Laced,Embossed,Studded,Lizardscale,Flared,Leatherplate,Embroidered,Bound,Sleek,Serpentscale,Cinched,Cavalry,Dragonscale,Drakeskin,Featherweight",
    " Boots",
  ),
  ...boots(
    "Energy Shield",
    "Straw,Wrapped,Lattice,Feathered,Flax,Studded,Elaborate,Laced,Bangled,Dunerunner,Bound,Sandsworn,Sekhema",
    " Sandals",
  ),
  ...boots("Energy Shield", "Silk,Elegant,Luxurious", " Slippers"),
  ...boots(
    "Evasion/Energy Shield",
    "Frayed,Threaded,Hunting,Steelpoint,Velour,Bladed,Wayfarer,Silverbuckled,Treerunner,Wanderer,Charmed,Quickslip,Daggerfoot",
    " Shoes",
  ),
  ...boots("Armour/Evasion/Energy Shield", "Grand Cuisses"),
];
export type Side = "Prefix" | "Suffix";
export type Definition = {
  name: string;
  group: string;
  side: Side;
  level: number;
  tags: string[];
  classes: string[];
  pattern: string;
  ranges: [number, number][];
  requiresArmour?: boolean;
};
const armour = ["Boots", "Helmets", "Rings"];
const mods: Definition[] = [];
function add(
  group: string,
  side: Side,
  classes: string[],
  tags: string[],
  pattern: string,
  tiers: [string, number, number, number][],
) {
  for (const [name, level, min, max] of tiers)
    mods.push({
      name,
      level,
      group,
      side,
      classes,
      tags,
      pattern,
      ranges: [[min, max]],
    });
}
add(
  "IncreasedMana",
  "Prefix",
  ["Boots"],
  ["resource", "mana"],
  "+# to maximum Mana",
  [
    ["Beryl", 1, 10, 14],
    ["Chalybeous", 60, 105, 124],
  ],
);
add(
  "LifeRegeneration",
  "Suffix",
  ["Boots"],
  ["flat_life_regen", "resource", "life"],
  "# Life Regeneration per second",
  [["of Convalescence", 47, 13.1, 18]],
);
add(
  "ReducedChillDuration",
  "Suffix",
  ["Boots"],
  ["elemental", "cold", "ailment"],
  "#% reduced Chill Duration on you",
  [["of Dissipation", 63, 51, 55]],
);
add(
  "MovementVelocity",
  "Prefix",
  ["Boots"],
  ["speed"],
  "#% increased Movement Speed",
  [
    ["Runner's", 1, 10, 10],
    ["Sprinter's", 16, 15, 15],
    ["Stallion's", 33, 20, 20],
    ["Gazelle's", 46, 25, 25],
    ["Cheetah's", 65, 30, 30],
    ["Hellion's", 82, 35, 35],
  ],
);
add(
  "IncreasedLife",
  "Prefix",
  armour,
  ["resource", "life"],
  "+# to maximum Life",
  [
    ["Hale", 1, 10, 19],
    ["Healthy", 6, 20, 29],
    ["Sanguine", 16, 30, 39],
    ["Stalwart", 24, 40, 59],
    ["Stout", 33, 60, 79],
    ["Robust", 38, 80, 99],
    ["Rotund", 46, 100, 119],
    ["Virile", 54, 120, 139],
  ],
);
add(
  "IncreasedLife",
  "Prefix",
  ["Helmets", "Boots"],
  ["resource", "life"],
  "+# to maximum Life",
  [["Athlete's", 60, 140, 159]],
);
function resistance(element: string, names: string[], levels: number[]) {
  add(
    element + "Resistance",
    "Suffix",
    armour,
    ["resistance", "elemental", element.toLowerCase()],
    "+#% to " + element + " Resistance",
    names.map((name, i) => ["of " + name, levels[i]!, 6 + i * 5, 10 + i * 5]),
  );
}
resistance(
  "Cold",
  [
    "the Seal",
    "the Penguin",
    "the Narwhal",
    "the Yeti",
    "the Walrus",
    "the Polar Bear",
    "the Ice",
    "Haast",
  ],
  [1, 14, 26, 38, 50, 60, 71, 82],
);
resistance(
  "Fire",
  [
    "the Whelpling",
    "the Salamander",
    "the Drake",
    "the Kiln",
    "the Furnace",
    "the Volcano",
    "Magma",
    "Tzteosh",
  ],
  [1, 12, 24, 36, 48, 60, 71, 82],
);
resistance(
  "Lightning",
  [
    "the Cloud",
    "the Squall",
    "the Storm",
    "the Thunderhead",
    "the Tempest",
    "the Maelstrom",
    "the Lightning",
    "Ephij",
  ],
  [1, 13, 25, 37, 49, 60, 71, 82],
);
add(
  "EvasionRating",
  "Prefix",
  ["Rings"],
  ["defences", "evasion"],
  "+# to Evasion Rating",
  [["Vaporous", 54, 142, 174]],
);
for (const [name, level, min, max] of [
  ["of the Brute", 1, 5, 8],
  ["of the Wrestler", 11, 9, 12],
] as const) {
  mods.push({
    name,
    level,
    group: "Strength",
    side: "Suffix",
    classes: [...armour, "Two Hand Maces"],
    tags: ["attribute"],
    pattern: "+# to Strength",
    ranges: [[min, max]],
    requiresArmour: true,
  });
}
mods.push(
  {
    name: "Crackling",
    level: 33,
    group: "LocalLightningDamage",
    side: "Prefix",
    classes: ["Two Hand Maces"],
    tags: ["damage", "elemental", "lightning", "attack"],
    pattern: "Adds # to # Lightning Damage",
    ranges: [
      [1, 4],
      [48, 70],
    ],
  },
  {
    name: "of Warmth",
    level: 8,
    group: "LightRadiusAndManaRegeneration",
    side: "Suffix",
    classes: ["Rings"],
    tags: ["resource", "mana"],
    pattern: "#% increased Mana Regeneration Rate|#% increased Light Radius",
    ranges: [
      [8, 12],
      [5, 5],
    ],
  },
);
export const catalogue = { bases, mods };

export async function loadCatalogue(
  db: Awaited<ReturnType<typeof openStorage>>,
) {
  const rows: Knowledge[] = [
    ...bases.map((b) => ({
      kind: "base" as const,
      id: revision + b.category + ":" + b.name,
      name: b.name,
      classification: b.category,
      source,
      properties: { ...provenance, defence: b.defence },
    })),
    ...mods.map((m) => ({
      kind: "modifier" as const,
      id: revision + m.group + ":" + m.name,
      classification: m.side,
      source,
      verified: false,
      metadata: {
        ...provenance,
        group: m.group,
        name: m.name,
        level: m.level,
        definition: JSON.stringify(m),
      },
    })),
  ];
  // Only activate rows identical to the expected revision. Never replace a divergent record.
  const existing = await Promise.all(
    rows.map((row) => db.get(row.kind, row.id)),
  );
  const missing = rows.filter((_, i) => !existing[i]);
  if (missing.length) await db.save(missing);
  const matches = (i: number) =>
    !existing[i] || JSON.stringify(existing[i]) === JSON.stringify(rows[i]);
  return {
    bases: bases.filter((_, i) => matches(i)),
    mods: mods.filter((_, i) => matches(i + bases.length)),
  };
}
