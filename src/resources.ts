import { essences } from "./essences";
import { ids } from "./prices";
export { essences };
const base = "Metadata/Items/Currency/";
export const resourceNames = new Map<string, string>();
const families: Record<string, string> = {
  "the Body": "Life",
  "the Mind": "Mana",
  Enhancement: "Defences",
  Abrasion: "Physical",
  Flames: "Fire",
  Ice: "Cold",
  Electricity: "Lightning",
  Ruin: "Chaos",
  Battle: "Attack",
  Sorcery: "Caster",
  Haste: "Speed",
  "the Infinite": "Attribute",
  Seeking: "Critical",
  Insulation: "FireResist",
  Thawing: "ColdResist",
  Grounding: "LightningResist",
  Alacrity: "SpeedCaster",
  Opulence: "Rarity",
  Command: "Ally",
};
for (const { name } of essences) {
  const [tier, family] = name.split("Essence of ");
  const key = families[family!];
  if (!key) throw Error("Unknown essence family");
  resourceNames.set(base + "Currency" + tier!.trim() + "Essence" + key, name);
}
export const catalysts = Object.entries({
  Life: "Flesh",
  Mana: "Neural",
  Defences: "Carapace",
  Physical: "Uul-Netol's",
  Fire: "Xoph's",
  Cold: "Tul's",
  Lightning: "Esh's",
  Chaos: "Chayula's",
  Attack: "Reaver",
  Caster: "Sibilant",
  Speed: "Skittering",
  Attribute: "Adaptive",
  Minion: "Necrotic",
}).flatMap(([key, label]) =>
  [false, true].map((refined) => {
    const name = (refined ? "Refined " : "") + label + " Catalyst";
    resourceNames.set(
      base + "Currency" + (refined ? "Jewel" : "Jewellery") + "Quality" + key,
      name,
    );
    return { name, refined, tag: key.toLowerCase() };
  }),
);
const omens: Record<string, string> = {
  "Abyssal Echoes": "AbyssRerollOptions",
  Light: "AnnulRemoveAbyssMod",
  Whittling: "ChaosLowestLevelMod",
  "Greater Exaltation": "ExaltAddTwoMods",
  "Greater Annulment": "AnnulRemoveTwoMods",
  "Catalysing Exaltation": "ExaltConsumeQuality",
  "Homogenising Exaltation": "ExaltAddExistingModType",
  "Homogenising Coronation": "RegalAddExistingModType",
};
export const sides = ["Prefix", "Suffix"] as const;
export function direction(side: (typeof sides)[number]) {
  return side === "Prefix" ? "Sinistral" : "Dextral";
}
for (const side of sides) {
  const plural = side + "es";
  for (const [name, id] of Object.entries({
    Coronation: "Regal" + side,
    Exaltation: "ExaltAdd" + plural,
    Alchemy: "AlchemyMaximum" + plural,
    Necromancy: "AbyssAdd" + plural,
    Erasure: "Chaos" + side,
    Annulment: "AnnulRemove" + plural,
    Crystallisation: "PerfectEssence" + side,
  }))
    omens[direction(side) + " " + name] = id;
}
for (const [name, id] of Object.entries(omens))
  resourceNames.set(base + "OmenOn" + id, "Omen of " + name);
export const marks = [
  {
    key: "Armour",
    classes: "Helmets|Body Armours|Gloves|Boots|Shields|Bucklers|Foci|Belts",
    names: ["Scarlet Hide", "Incurable Hide", "Undying Hide"],
    upgrade: "Sanguar Thread",
  },
  {
    key: "Weapon",
    classes:
      "Bows|Crossbows|Quivers|Quarterstaves|Staves|Wands|Sceptres|Spears|One Hand Maces|Two Hand Maces|One Hand Axes|Two Hand Axes|One Hand Swords|Two Hand Swords|Claws|Daggers|Flails|Talismans|Traps",
    names: ["Crimson Iron", "Sanguine Iron", "Sovereign Iron"],
    upgrade: "Sanguar Resin",
  },
  {
    key: "Jewellery",
    classes: "Rings|Amulets",
    names: ["Vermilion Gold", "Auric Gold", "Eternal Gold"],
    upgrade: "Sanguar Oil",
  },
];
for (const m of marks)
  [...m.names, m.upgrade].forEach((name, i) =>
    resourceNames.set(
      base + "ConquerorsReforge" + m.key + ["Low", "", "High", "ModTier"][i],
      name,
    ),
  );
export const bloodvials = [
  {
    name: "Bloodvial of Komaki",
    key: "Karui",
    classes:
      "Bows|Crossbows|Daggers|One Hand Maces|Two Hand Maces|Sceptres|Spears|One Hand Swords|Two Hand Swords|Talismans|Quarterstaves|Traps|Wands|Staves",
    goal: "Weapon-specific effects and skill triggers",
  },
  {
    name: "Bloodvial of Eldra",
    key: "Ezomyte",
    classes: "Boots|Gloves|Helmets|Body Armours",
    goal: "Armour-specific defensive or utility effects",
  },
  {
    name: "Bloodvial of Rithva",
    key: "Maraketh",
    classes: "Amulets|Rings",
    goal: "Granted skills on amulets or storm and reservation effects on rings",
  },
  {
    name: "Bloodvial of Sevira",
    key: "VampireJewellery",
    classes: "Amulets|Belts",
    goal: "Granted skills on amulets or charm and ring bonuses on belts",
  },
];
export const bones = [
  {
    name: "Preserved Rib",
    key: "Armour",
    classes: "Boots|Gloves|Helmets|Body Armours",
  },
  {
    name: "Preserved Collarbone",
    key: "Jewellery",
    classes: "Rings|Amulets|Belts",
  },
  {
    name: "Preserved Jawbone",
    key: "Weapon",
    classes: marks.find((m) => m.key === "Weapon")!.classes,
  },
];
for (const b of bloodvials)
  resourceNames.set(base + "ConquerorsReforge" + b.key, b.name);
for (const b of bones)
  resourceNames.set(base + "AbyssalBenchTicket" + b.key, b.name);
const byName = new Map([...resourceNames].map(([id, name]) => [name, id]));
for (const [key, name] of Object.entries(ids))
  if (!byName.has(name)) byName.set(name, base + "Currency" + key);
export function resourceId(name: string) {
  return byName.get(name);
}
