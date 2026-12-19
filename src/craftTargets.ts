import { resourceId, essences } from "./resources";
import type { Equipment } from "./crafting";
// Resale preferences only. Recipe legality always comes from the mechanics layer.
const defaults = [
  {
    category: "Helmets",
    requires: ["Energy Shield"],
    excludes: ["Armour", "Evasion Rating"],
    inputs: essences
      .filter((e) => e.name.endsWith("Essence of the Body"))
      .map((e) => resourceId(e.name)),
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
  inputs: { id: string }[],
  rules: ReturnType<typeof alternativesFor> = [],
) {
  return rules.find((r) => inputs.some((i) => r.inputs.includes(i.id)))?.reason;
}

import { modifierLabel as label } from "./modifierLabel";
export const blank = {
  group: "",
  label: "",
  method: "",
  hit: "",
  miss: "",
  recovered: "",
};
export function targetDefaults(
  groups: string[],
  category: string,
  pinned: typeof blank | null,
  targets: import("./buildKnowledge").BuildFit["targets"] = [],
) {
  const helmet = category === "Helmets";
  const chosen = helmet
    ? ["LocalEnergyShieldPercent", "IncreasedLife", "IncreasedMana"]
    : ["MovementVelocity", "IncreasedLife", "IncreasedMana"];
  const usable = [
    ...new Set(
      [...targets.map((t) => t.group), ...chosen, ...groups].filter((g) =>
        groups.includes(g),
      ),
    ),
  ].slice(0, 3);
  const rows = usable.map((group) => ({
    ...blank,
    group,
    label:
      helmet && group === "LocalEnergyShieldPercent"
        ? "Pure ES"
        : helmet && group === "IncreasedLife"
          ? "Hybrid Life / ES"
          : label(group),
  }));
  if (pinned && groups.includes(pinned.group))
    return [pinned, ...rows.filter((r) => r.group !== pinned.group)].slice(
      0,
      3,
    );
  return rows;
}
