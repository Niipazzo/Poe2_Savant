import {
  currencies,
  currentPatch,
  modifierFloor,
  type Variant,
} from "./crafting";
import { scopeError } from "./gameContext";
import type { PoolView, Tier } from "./pools";

export const rolls = [
  ...currencies,
  { id: "exalt", name: "Exalted Orb", from: "Rare", to: "Rare" },
] as const;
export type Action = (typeof rolls)[number]["id"];
export type RollModel = {
  patch: string;
  league: string;
  revision: string;
  action: Action;
  variant: Variant;
  source: string;
  complete: boolean;
  ids: string[];
  base: string;
  category: string;
  level: number;
  selection: "flat" | "side";
  prefix?: number;
};
type RuleOut = { tier: Tier; reason: string };
export type View = PoolView & {
  preview?: boolean;
  unavailable?: readonly string[];
};
export function scopeBlock(pool: View) {
  const { input } = pool;
  if (!input) return pool.reason;
  if (input.patch !== currentPatch || (!pool.preview && scopeError(input)))
    return "No matching action rules for this patch and league.";
  return input.restriction
    ? "Unverified restriction · " + input.restriction
    : "";
}
export function actionPool(
  pool: View,
  action: Action,
  variant: Variant = "Base",
) {
  const { input, revision } = pool;
  const rule = rolls.find((r) => r.id === action)!;
  const floor = modifierFloor(action, variant);
  const rows: Tier[] = [],
    excluded: RuleOut[] = [],
    uncertain: Tier[] = [];
  const open = { Prefix: 0, Suffix: 0 };
  const result = (reason = "") => ({
    rows,
    excluded,
    uncertain,
    open,
    reason,
    action,
    variant,
    revision,
    input,
    preview: !!pool.preview,
    floor,
  });
  if (!input) return result(pool.reason);
  if (
    pool.unavailable?.includes(
      (variant === "Base" ? "" : variant + " ") + rule.name,
    )
  )
    return result("Currency unavailable in active knowledge.");
  const block = scopeBlock(pool);
  if (block) return result(block);
  if (input.rarity !== rule.from)
    return result("Requires " + rule.from + " equipment.");
  if (input.level < floor)
    return result("Requires item level " + floor + " or higher.");
  const max = rule.to === "Magic" ? 1 : input.category === "Jewels" ? 2 : 3;
  open.Prefix = max - input.occupied.Prefix;
  open.Suffix = max - input.occupied.Suffix;
  if (!open.Prefix && !open.Suffix) return result("Both affix sides are full.");
  for (const tier of input.tiers) {
    const reason = pool.blocked.includes(tier.group)
      ? "Occupied modifier group"
      : !open[tier.side]
        ? tier.side + " slots full"
        : tier.level > input.level
          ? "Requires item level " + tier.level
          : tier.weight.kind === "confirmed" && tier.weight.value === 0
            ? "Confirmed zero weight"
            : "";
    if (reason) excluded.push({ tier, reason });
    // PoB groups are blocking groups. They do not prove the game's exception type.
    else if (tier.level < floor) uncertain.push(tier);
    else rows.push(tier);
  }
  rows.sort((a, b) => a.group.localeCompare(b.group) || b.level - a.level);
  return result();
}
export type Roll = ReturnType<typeof actionPool>;
export type Odds = {
  kind: "Guaranteed" | "Verified" | "Estimated" | "Unknown";
  value: number | null;
  reason: string;
};
function unknown(reason: string): Odds {
  return { kind: "Unknown", value: null, reason };
}
function valid(w: Tier["weight"]) {
  if (w.kind === "unknown" || !Number.isFinite(w.value) || w.value < 0)
    return false;
  return (
    w.kind === "confirmed" ||
    (Number.isSafeInteger(w.samples) &&
      w.samples > 0 &&
      !!w.method.trim() &&
      w.interval.every(Number.isFinite) &&
      w.interval[0] >= 0 &&
      w.interval[0] <= w.value &&
      w.interval[1] >= w.value)
  );
}
// Model ids attest the exact post-filter denominator. An absent model is never a uniform draw.
export function chance(
  roll: Roll,
  group: string,
  model = roll.input?.model,
  minimum?: number,
  id?: string,
): Odds {
  const { input, rows } = roll;
  if (roll.reason || !input) return unknown(roll.reason || "No matching pool.");
  if (roll.preview) return unknown("Unconfirmed patch or league.");
  if (roll.uncertain.length)
    return unknown("Minimum-level exceptions unresolved.");
  if (!model?.complete || !model.source.trim())
    return unknown("Partial coverage · Spawn weights unknown");
  if (
    model.patch !== input.patch ||
    model.league !== input.league ||
    model.base !== input.base ||
    model.category !== input.category ||
    model.level !== input.level ||
    model.action !== roll.action ||
    model.variant !== roll.variant ||
    model.revision !== roll.revision
  )
    return unknown("Weight evidence does not match this action.");
  const ids = new Set(model.ids);
  if (
    !rows.length ||
    ids.size !== rows.length ||
    ids.size !== model.ids.length ||
    new Set(rows.map((t) => t.id)).size !== rows.length ||
    rows.some((t) => !ids.has(t.id) || !valid(t.weight))
  )
    return unknown("Incomplete or invalid weights.");
  if (minimum !== undefined && !Number.isFinite(minimum))
    return unknown("Invalid threshold.");
  if (!input.tiers.some((t) => t.group === group && (!id || id === t.id)))
    return unknown("Target not in this reference.");
  const misses = new Set<string>();
  let estimated = false;
  const totals = { Prefix: 0, Suffix: 0 },
    hits = { Prefix: 0, Suffix: 0 };
  for (const t of rows) {
    if (t.weight.kind === "unknown") return unknown("Missing weight.");
    estimated ||= t.weight.kind === "estimated";
    const w = t.weight.value;
    totals[t.side] += w;
    if (t.group !== group || (id !== undefined && t.id !== id)) {
      if (w > 0) misses.add(t.side);
      continue;
    }
    if (minimum !== undefined) {
      const bound = t.bounds[0];
      if (t.bounds.length !== 1 || !bound || !bound.every(Number.isFinite))
        return unknown("No single roll range.");
      if (minimum > Math.max(...bound)) {
        if (w > 0) misses.add(t.side);
        continue;
      }
      if (minimum > Math.min(...bound))
        return unknown("Within-tier roll distribution unknown.");
    }
    hits[t.side] += w;
  }
  const total = totals.Prefix + totals.Suffix;
  if (!Number.isFinite(total) || total <= 0)
    return unknown("No positive denominator.");
  let value: number;
  if (model.selection === "flat") value = (hits.Prefix + hits.Suffix) / total;
  else if (model.selection === "side") {
    const p = model.prefix;
    if (
      p === undefined ||
      !Number.isFinite(p) ||
      p < 0 ||
      p > 1 ||
      (p > 0 && !totals.Prefix) ||
      (p < 1 && !totals.Suffix)
    )
      return unknown("Side selection unknown.");
    value =
      (p ? p * (hits.Prefix / totals.Prefix) : 0) +
      (p < 1 ? (1 - p) * (hits.Suffix / totals.Suffix) : 0);
  } else return unknown("Selection rule unknown.");
  const missPossible =
    model.selection === "flat"
      ? misses.size > 0
      : (model.prefix !== 0 && misses.has("Prefix")) ||
        (model.prefix !== 1 && misses.has("Suffix"));
  if (
    (value === 1 && missPossible) ||
    (value === 0 &&
      ((hits.Prefix > 0 &&
        (model.selection === "flat" || model.prefix !== 0)) ||
        (hits.Suffix > 0 &&
          (model.selection === "flat" || model.prefix !== 1))))
  )
    return unknown("Probability beyond numeric precision.");
  return {
    kind: estimated ? "Estimated" : value === 1 ? "Guaranteed" : "Verified",
    value,
    reason: model.source,
  };
}

export function initialAction(rarity: string, occupied: number): Action {
  return rarity === "Normal"
    ? "transmute"
    : rarity === "Rare"
      ? "exalt"
      : occupied < 2
        ? "augment"
        : "regal";
}
