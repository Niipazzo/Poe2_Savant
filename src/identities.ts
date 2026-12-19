export const supportedClasses = new Set(
  "Helmets|Body Armours|Gloves|Boots|Shields|Bucklers|Foci|Quivers|Belts|Rings|Amulets|Bows|Crossbows|Quarterstaves|Staves|Wands|Sceptres|Spears|Flails|Daggers|Claws|One Hand Maces|Two Hand Maces|One Hand Swords|Two Hand Swords|One Hand Axes|Two Hand Axes|Talismans|Jewels|Life Flasks|Mana Flasks|Charms|Waystones|Traps".split(
    "|",
  ),
);

export type ItemState = {
  rarity: string;
  Prefix: number;
  Suffix: number;
  named: boolean;
  transitions: string[];
};
export type ItemClass = {
  techniques?: string[];
  states?: ItemState[];
  id: string;
  name: string;
  rareSlots: 2 | 3;
};
export type Acquisition = {
  modifiers: Map<string, string>;
  classes: Map<string, ItemClass>;
  bases: Map<string, { id: string; name: string; label: string }>;
};
export function slots(item: { rareSlots?: number; category: string }) {
  return item.rareSlots ?? (item.category === "Jewels" ? 2 : 3);
}
export function baseKey(category: string, name: string) {
  return JSON.stringify([category, name]);
}
export type CurrencyRef = {
  priority?: number;
  id: string;
  name: string;
  label: string;
};
export type Eligibility = {
  techniques?: readonly string[];
  unavailable?: readonly string[];
  retired?: readonly string[];
  resources?: readonly CurrencyRef[];
};
export function excluded(view: Eligibility, name: string, id?: string) {
  const ref = view.resources?.find((r) => r.name === name || r.label === name);
  const key = id ?? ref?.id;
  return (
    !!(view.resources && !ref && !view.resources.some((r) => r.id === id)) ||
    !!(key && view.retired?.includes(key)) ||
    !!view.unavailable?.includes(ref?.name ?? name)
  );
}

export function displayCurrency(view: Eligibility, name: string) {
  return view.resources?.find((r) => r.name === name)?.label ?? name;
}

type CapacityInput = {
  category: string;
  rareSlots?: number;
  states?: ItemState[];
};
export function capacity(item: CapacityInput, rarity: string) {
  const state = item.states?.find((s) => s.rarity === rarity);
  const n =
    rarity === "Normal"
      ? 0
      : rarity === "Magic"
        ? 1
        : rarity === "Rare"
          ? slots(item)
          : 0;
  return { Prefix: state?.Prefix ?? n, Suffix: state?.Suffix ?? n };
}
export function permits(item: CapacityInput, from: string, to: string) {
  if (from === to) return true;
  const state = item.states?.find((s) => s.rarity === from);
  return state
    ? state.transitions.includes(to)
    : from !== "Rare" && (to === "Magic" || to === "Rare");
}

// Unscoped views are the original in-memory fixtures. Production supplies a reviewed list.
export function supportsTechniques(view: Eligibility) {
  return view.techniques?.includes("equipment@1") ?? !view.resources;
}
