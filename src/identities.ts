export const supportedClasses = new Set(
  "Helmets|Body Armours|Gloves|Boots|Shields|Bucklers|Foci|Quivers|Belts|Rings|Amulets|Bows|Crossbows|Quarterstaves|Staves|Wands|Sceptres|Spears|Flails|Daggers|Claws|One Hand Maces|Two Hand Maces|One Hand Swords|Two Hand Swords|One Hand Axes|Two Hand Axes|Talismans|Jewels|Life Flasks|Mana Flasks|Charms|Waystones|Traps".split(
    "|",
  ),
);

export type ItemClass = { id: string; name: string; rareSlots: 2 | 3 };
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
  programsOnly?: boolean;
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
