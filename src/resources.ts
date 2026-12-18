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
    Erasure: "Chaos" + side,
    Annulment: "AnnulRemove" + plural,
    Crystallisation: "PerfectEssence" + side,
  }))
    omens[direction(side) + " " + name] = id;
}
for (const [name, id] of Object.entries(omens))
  resourceNames.set(base + "OmenOn" + id, "Omen of " + name);
const byName = new Map([...resourceNames].map(([id, name]) => [name, id]));
for (const [key, name] of Object.entries(ids))
  if (!byName.has(name)) byName.set(name, base + "Currency" + key);
export function resourceId(name: string) {
  return byName.get(name);
}
