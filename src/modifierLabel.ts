export function modifierLabel(group: string) {
  // PoB's stacking group describes overflow behaviour, not the modifier text.
  if (group === "AdditionalArrowChanceCanExceed100%")
    return "Bow Attacks · Surpassing chance to fire an additional Projectile";
  return group.replace(/([a-z])([A-Z])/g, "$1 $2");
}
