import type { Equipment } from "./crafting";
// Resale preferences only. Recipe legality always comes from the mechanics layer.
const defaults = [
  {
    category: "Helmets",
    requires: ["Energy Shield"],
    excludes: ["Armour", "Evasion Rating"],
    alternative: "Essence of the Body",
    reason: "Hybrid Life/ES target only",
  },
];
export function alternativesFor(item: Equipment) {
  const stats = new Set(item.properties.map((p) => p.split(":")[0]));
  return defaults.filter(
    (r) =>
      item.category === r.category &&
      r.requires.every((x) => stats.has(x)) &&
      !r.excludes.some((x) => stats.has(x)),
  );
}
export function alternativeReason(
  name: string,
  rules: ReturnType<typeof alternativesFor> = [],
) {
  return rules.find((r) => name.endsWith(r.alternative))?.reason;
}
