import { container, layout } from "./identities";
import { excluded as unavailable } from "./identities";
import { capacity, permits } from "./identities";
import { currentPatch, type Variant } from "./crafting";
import {
  canChange,
  tierLimit,
  rolls,
  actionKey,
  defaultPrograms,
  selectionId,
  type Program,
} from "./actionPrograms";
export { rolls };
import { scopeError } from "./gameContext";
import { allowed, zeroWeight, type PoolView, type Tier } from "./pools";

export type Action = (typeof rolls)[number]["id"];
export type RollModel = {
  patch: string;
  league: string;
  revision: string;
  action: string;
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
export type View = PoolView &
  import("./identities").Eligibility & {
    goals?: import("./goals").Goals;
    fit?: import("./buildKnowledge").BuildFit;
    recipes?: import("./recipes").Entry[];
    actions?: readonly Program[];
    preview?: boolean;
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
export function selectedProgram(
  view: View,
  id: string,
  variant: Variant = "Base",
) {
  const key = actionKey(id, variant);
  if (view.retired?.includes(key)) return;
  return (view.actions ?? defaultPrograms).find((a) => a.id === key);
}
export function rollOptions(view: View) {
  return (view.actions ?? defaultPrograms)
    .filter(
      (p) =>
        !view.retired?.includes(p.id) &&
        !p.rescan &&
        !p.inputs.some((i) => unavailable(view, i.name, i.id)),
    )
    .map((program) => {
      const id = selectionId(program);
      return { ...program, id, custom: id === program.id };
    });
}
export function guidanceActions(view: View) {
  return legalPrograms(view)
    .filter((a) => !a.program.rescan && !a.program.change)
    .map(({ id, program: { name, from, to } }) => ({
      id,
      name,
      from,
      to,
      revision: 1,
    }));
}
export function changeTargets(
  input: NonNullable<View["input"]>,
  change: NonNullable<Program["change"]>,
  side?: Program["side"],
  protectedGroups?: string[],
) {
  const { installed, category, rarity } = input;
  const { mode, target } = change;
  if (mode === "catalyst") {
    if (
      !["Rings", "Amulets", "Jewels"].includes(category) ||
      (input.quality ?? 0) >= 20
    )
      return [];
    return installed.filter((t) => t.tags.includes(target));
  }
  if (mode === "reroll")
    return installed.some((t) => t.bounds.length !== 1 || t.lines.length !== 1)
      ? []
      : installed.filter(
          (t) =>
            canChange(t.group, protectedGroups) &&
            t.bounds[0]![0] !== t.bounds[0]![1],
        );
  if (mode === "replace" && !change.sequential && rarity !== "Rare") return [];
  if (installed.length < 2) return [];
  return installed.filter(
    (t) => canChange(t.group, protectedGroups) && (!side || t.side === side),
  );
}
export function actionPool(
  pool: View,
  action: string,
  variant: Variant = "Base",
) {
  const program = selectedProgram(pool, action, variant);
  return program
    ? resolvedPool(pool, program)
    : programPool(pool, undefined, action, variant);
}
// Probability evidence must use the same action and grade for every selector.
function resolvedPool(view: View, program: Program) {
  const id = selectionId(program);
  if (id === program.id) return programPool(view, program, id, "Base");
  const [base, grade] = id.split(":");
  return programPool(
    view,
    program,
    base!,
    grade === "Greater" || grade === "Perfect" ? grade : "Base",
  );
}
function programPool(
  pool: View,
  program: Program | undefined,
  action: string,
  variant: Variant,
) {
  const { input, revision } = pool;
  const floor = program?.floor ?? 0;
  const rows: Tier[] = [],
    excluded: RuleOut[] = [],
    uncertain: Tier[] = [];
  const open = { Prefix: 0, Suffix: 0 };
  const result = (reason = "") => ({
    program,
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
  if (!program || program.inputs.some((i) => unavailable(pool, i.name, i.id)))
    return result("Currency unavailable in active knowledge.");
  const { conditions } = program;
  if (
    conditions.categories.length &&
    !conditions.categories.includes(input.category)
  )
    return result("Unsupported equipment class.");
  if (conditions.tags.some((tag) => !input.tags.includes(tag)))
    return result("Required tag missing.");
  if (input.level < conditions.level)
    return result("Item level below the action minimum.");
  const block = scopeBlock(pool);
  if (block) return result(block);
  if (input.rarity !== program.from)
    return result("Requires " + program.from + " equipment.");
  if (input.level < floor)
    return result("Requires item level " + floor + " or higher.");
  if (program.change?.sequential) {
    const targets = changeTargets(
      input,
      program.change,
      program.side,
      program.protectedGroups,
    );
    if (!targets.length) return result("No eligible removal.");
    for (const removed of targets) {
      const choices = replacementChoices(pool, program, removed);
      if (!choices.length)
        return result("No verified replacement after removal.");
      for (const t of choices) if (!rows.includes(t)) rows.push(t);
    }
    return result();
  }
  if (program.change)
    return result(
      changeTargets(
        input,
        program.change,
        program.side,
        program.protectedGroups,
      ).length
        ? ""
        : "No verified targets for " + program.change.mode,
    );
  if (program.rescan) return result();
  if (!permits(input, input.rarity, program.to))
    return result("Unsupported rarity transition.");
  const max = capacity(input, program.to);
  // Reassign known rolls to their destination containers, retaining hidden occupancy.
  const occupied = { ...input.occupied };
  for (const t of input.installed) {
    if (!container(input, input.rarity, t.group)) occupied[t.side]--;
    if (!container(input, program.to, t.group)) occupied[t.side]++;
  }
  if (occupied.Prefix < 0 || occupied.Suffix < 0)
    return result("Conflicting occupied slots.");
  open.Prefix = max.Prefix - occupied.Prefix;
  open.Suffix = max.Suffix - occupied.Suffix;
  if (open.Prefix < 0 || open.Suffix < 0)
    return result("Existing affixes exceed capacity.");
  if (
    !layout(
      input,
      program.to,
      input.installed.map((t) => t.group),
    )
  )
    return result("Invalid container relationship.");
  if (
    !open.Prefix &&
    !open.Suffix &&
    !input.states?.find((s) => s.rarity === program.to)?.containers?.length
  )
    return result("Both affix sides are full.");
  for (const tier of input.tiers) {
    const reason =
      program.container &&
      container(input, program.to, tier.group)?.id !== program.container
        ? "Outside requested container"
        : program.force && tier.group !== program.force
          ? "Outside forced group"
          : program.side && program.side !== tier.side
            ? "Restricted affix side"
            : pool.blocked.includes(tier.group)
              ? "Occupied modifier group"
              : !layout(input, program.to, [
                    ...input.installed.map((t) => t.group),
                    tier.group,
                  ])
                ? "Container unavailable"
                : !container(input, program.to, tier.group) && !open[tier.side]
                  ? tier.side + " slots full"
                  : program.ceiling !== undefined &&
                      tier.level > program.ceiling
                    ? "Above modifier level ceiling"
                    : tier.level > input.level
                      ? "Requires item level " + tier.level
                      : zeroWeight(tier)
                        ? "Confirmed zero weight"
                        : "";
    if (reason) excluded.push({ tier, reason });
    // PoB groups are blocking groups. They do not prove the game's exception type.
    else if (
      tierLimit(program, tier.level, input.level) === "Below verified floor"
    )
      uncertain.push(tier);
    else rows.push(tier);
  }
  rows.sort((a, b) => a.group.localeCompare(b.group) || b.level - a.level);
  return result();
}
export function legalPrograms(view: View) {
  const input = view.input;
  if (
    !input ||
    scopeBlock(view) ||
    ["Life Flasks", "Mana Flasks", "Charms", "Waystones"].includes(
      input.category,
    )
  )
    return [];
  return (view.actions ?? defaultPrograms).flatMap((program) => {
    if (program.sequence || view.retired?.includes(program.id)) return [];
    const id = selectionId(program);
    const pool = resolvedPool(view, program);
    if (
      pool.reason ||
      (!program.rescan &&
        !program.change &&
        !pool.rows.some((t) => t.adds.every((tag) => input.tags.includes(tag))))
    )
      return [];
    return [{ id, program, pool }];
  });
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
  if (roll.program?.force && rows.length && !id && minimum === undefined)
    return {
      kind: "Guaranteed",
      value: group === roll.program.force ? 1 : 0,
      reason: "Reviewed forced group",
    };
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

export function remainingPool(
  input: NonNullable<View["input"]>,
  installed: Tier[],
) {
  if (
    !layout(
      input,
      input.rarity,
      installed.map((t) => t.group),
    )
  )
    return { reason: "Removal breaks container requirement." } as const;
  for (const t of installed) {
    const otherTags = new Set([
      ...input.baseTags,
      ...installed.filter((x) => x !== t).flatMap((x) => x.adds),
    ]);
    if (!allowed(t, otherTags))
      return { reason: "Removal breaks a required spawn tag." } as const;
  }
  const tags = new Set([
    ...input.baseTags,
    ...installed.flatMap((t) => t.adds),
  ]);
  const tiers = [...input.tiers, ...input.removalExtras].filter((t) =>
    allowed(t, tags),
  );
  return { reason: "", tags: [...tags], tiers } as const;
}
export function replacementChoices(
  view: View,
  program: Program,
  removed: Tier,
): Tier[] {
  const input = view.input;
  if (
    !input ||
    !program.change ||
    !changeTargets(
      input,
      program.change,
      program.side,
      program.protectedGroups,
    ).includes(removed)
  )
    return [];
  const installed = input.installed.filter((t) => t !== removed);
  const remaining = remainingPool(input, installed);
  if (remaining.reason) return [];
  const occupied = { ...input.occupied };
  if (!container(input, input.rarity, removed.group)) occupied[removed.side]--;
  const addition = { ...program };
  delete addition.change;
  const next = programPool(
    {
      ...view,
      input: {
        ...input,
        installed,
        occupied,
        tags: [...remaining.tags],
        tiers: remaining.tiers,
      },
      blocked: installed.map((t) => t.group),
    },
    addition,
    program.id,
    "Base",
  );
  return next.reason
    ? []
    : next.rows.filter((t) =>
        t.adds.every((tag) => remaining.tags.includes(tag)),
      );
}
