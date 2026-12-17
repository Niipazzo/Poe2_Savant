import type { Summary } from "./catalogue";
import type { parseItem } from "./parser";
export type Equipment = Extract<
  ReturnType<typeof parseItem>,
  { status: "Item" }
>;
export const reference = {
  patch: "0.5.5",
  currency: "https://lockit.gg/poe2/crafting/",
  modifiers: "https://poe2db.tw/us/Boots_str",
  data: "https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/732031fad4a21147c6f15c3d18cb553a32c1d537/src/Data",
  catalogue: "Path of Building PoE2 · 732031f",
} as const;
const currencies = [
  {
    id: "transmute",
    name: "Orb of Transmutation",
    from: "Normal",
    to: "Magic",
    revision: 1,
  },
  {
    id: "augment",
    name: "Orb of Augmentation",
    from: "Magic",
    to: "Magic",
    revision: 1,
  },
  { id: "regal", name: "Regal Orb", from: "Magic", to: "Rare", revision: 1 },
] as const;
export type Currency = (typeof currencies)[number];

function uncertainty(item: Equipment, summary: Summary) {
  if (item.patch && item.patch !== reference.patch)
    return "Unverified patch " + item.patch + ".";
  if (item.restrictions.length)
    return "Outside supported rules · " + item.restrictions.join(", ") + ".";
  if (!summary.base) return "Base not verified.";
  if (summary.lines.some((line) => line.conflict))
    return "Conflicting modifier evidence.";
  if (!summary.open) return "Cannot confirm affix capacity.";
  if (summary.eligible === null)
    return "Unknown modifier. Check the item manually.";
  return null;
}
export function mechanics(item: Equipment, summary: Summary) {
  const issue = uncertainty(item, summary);
  const actions = currencies.map((currency) => {
    let reason = issue;
    if (!reason) {
      if (item.rarity !== currency.from)
        reason = "Requires " + currency.from + " equipment.";
      else if (
        currency.id === "augment" &&
        !summary.open?.Prefix &&
        !summary.open?.Suffix
      )
        reason = "Both magic slots are filled.";
    }
    return { ...currency, reason };
  });
  return { actions, issue };
}
