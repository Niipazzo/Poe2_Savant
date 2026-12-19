import { release, scopeError } from "./gameContext";
import type { Summary } from "./catalogue";
import type { parseItem } from "./parser";
export type Equipment = Extract<
  ReturnType<typeof parseItem>,
  { status: "Item" }
>;
export const reference = {
  patch: release.patch,
  currency: "https://lockit.gg/poe2/crafting/",
  modifiers: "https://poe2db.tw/us/Boots_str",
  data: "https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/732031fad4a21147c6f15c3d18cb553a32c1d537/src/Data",
  catalogue: "Path of Building PoE2 · 732031f",
} as const;
export const currencies = [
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
export type Variant = "Base" | "Greater" | "Perfect";
export function modifierFloor(action: string | undefined, variant: Variant) {
  if (variant === "Base") return 0;
  const early = action === "augment" || action === "transmute";
  return variant === "Greater" ? (early ? 44 : 35) : early ? 70 : 50;
}
export type Currency = (typeof currencies)[number];

export type CraftScope = import("./gameContext").GameContext;
export const currentPatch: string = release.patch;
export function ruleScope(item: Equipment, scope?: CraftScope) {
  const patch = scope?.patch ?? "",
    league = scope?.league ?? "";
  const error = scope
    ? (scope.error ?? scopeError(scope, item))
    : "Game context unverified.";
  return { patch, league, error, preview: !patch || !league };
}
function uncertainty(item: Equipment, summary: Summary) {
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
export function mechanics(
  item: Equipment,
  summary: Summary,
  scope?: CraftScope,
  conflict = false,
) {
  const context = ruleScope(item, scope);
  const issue =
    context.error ??
    (conflict ? "Conflicting modifier evidence." : uncertainty(item, summary));
  const actions = currencies
    .filter(
      (c) =>
        !scope?.unavailable?.includes(c.name) &&
        (!scope?.legalActions || scope.legalActions.includes(c.id)),
    )
    .map((currency) => {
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
        else if (currency.id === "augment" && !summary.eligible?.length)
          reason = "No eligible modifier confirmed for this slot.";
      }
      const blocked =
        !issue &&
        (item.rarity !== currency.from ||
          (currency.id === "augment" &&
            !summary.open?.Prefix &&
            !summary.open?.Suffix));
      return { ...currency, reason, blocked };
    });
  return { actions, issue, context };
}
