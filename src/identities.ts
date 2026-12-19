export const supportedClasses = new Set(
  "Helmets|Body Armours|Gloves|Boots|Shields|Bucklers|Foci|Quivers|Belts|Rings|Amulets|Bows|Crossbows|Quarterstaves|Staves|Wands|Sceptres|Spears|Flails|Daggers|Claws|One Hand Maces|Two Hand Maces|One Hand Swords|Two Hand Swords|One Hand Axes|Two Hand Axes|Talismans|Jewels|Life Flasks|Mana Flasks|Charms|Waystones|Traps".split(
    "|",
  ),
);

export type Container = {
  id: string;
  groups: string[];
  limit: number;
  requires?: string | undefined;
};
export type ItemState = {
  containers?: Container[] | undefined;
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
export const techniqueContracts = [
  "essence@1",
  "omen@1",
  "mark@1",
  "reveal@1",
  "quality@1",
  "removal@1",
] as const;
export type Technique = (typeof techniqueContracts)[number];
export function supportsTechniques(view: Eligibility, contract?: Technique) {
  const list: readonly string[] =
    view.techniques ?? (view.resources ? [] : techniqueContracts);
  return contract ? list.includes(contract) : list.length > 0;
}

type Layout = { states?: ItemState[] };
export function container(item: Layout, rarity: string, group: string) {
  return item.states
    ?.find((s) => s.rarity === rarity)
    ?.containers?.find((c) => c.groups.includes(group));
}
export function layout(item: Layout, rarity: string, groups: Iterable<string>) {
  const rules = item.states?.find((s) => s.rarity === rarity)?.containers ?? [];
  const counts = new Map<string, number>();
  for (const group of groups) {
    const c = container(item, rarity, group);
    if (c) counts.set(c.id, (counts.get(c.id) ?? 0) + 1);
  }
  return rules.every(
    (c) =>
      !counts.has(c.id) ||
      ((counts.get(c.id) ?? 0) <= c.limit &&
        (!c.requires || counts.has(c.requires))),
  );
}
export function validateContainers(rules: Container[]) {
  const names = new Set(["Prefix", "Suffix"]),
    groups = new Set<string>();
  for (const c of rules) {
    if (
      names.has(c.id) ||
      (c.requires && !rules.some((x) => x.id === c.requires))
    )
      throw Error("Invalid container");
    names.add(c.id);
    const seen = new Set<string>();
    for (let current: Container | undefined = c; current;) {
      if (seen.has(current.id)) throw Error("Cyclic container");
      seen.add(current.id);
      const parent: string | undefined = current.requires;
      current = rules.find((x) => x.id === parent);
    }
    for (const g of c.groups) {
      if (groups.has(g)) throw Error("Ambiguous container");
      groups.add(g);
    }
  }
}
