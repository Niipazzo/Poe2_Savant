import { permits, container } from "./identities";
import { supportsTechniques } from "./identities";
import { excluded } from "./identities";
import {
  remainingPool,
  chance,
  changeTargets,
  replacementChoices,
  selectedProgram,
  rollOptions,
  actionPool,
  scopeBlock,
  rolls,
  type View,
} from "./actionPools";
import { type Tier } from "./pools";
import { type Variant } from "./crafting";

import { rollExample, canChange } from "./actionPrograms";
import content from "./bundledCrafting.json" with { type: "json" };
import { z } from "zod";
export const specialized = z
  .array(
    z.strictObject({
      id: z.string().min(1),
      name: z.string().min(1),
      from: z.string().min(1),
      to: z.string().min(1),
      mode: z.enum(["remove", "replace", "reroll", "upgrade"]),
      contract: z.enum(["removal@1", "omen@1"]),
    }),
  )
  .parse(content.specialized);
export const actions = [...rolls, ...specialized];
export type Step = string;
export function previewActions(view: View) {
  return [
    ...rollOptions(view).filter(
      (p) => !p.sequence || supportsTechniques(view, p.sequence.contract),
    ),
    ...specialized.filter(
      (a) =>
        supportsTechniques(view, a.contract) &&
        !view.retired?.includes("action:" + a.id) &&
        !selectedProgram(view, a.id) &&
        !rolls.some((r) => r.id === a.id) &&
        !excluded(view, a.name),
    ),
  ];
}
export type Selection = {
  variant?: Variant;
  remove?: number | undefined;
  ids?: string[];
  edge?: "low" | "high";
};

// Resolve each candidate against the same constraints as a completed selection.
export function removalOptions(
  view: View,
  step: Step,
  variant: Variant = "Base",
) {
  return (view.input?.installed ?? []).flatMap((_, remove) => {
    const p = preview(view, step, { remove, variant });
    return p.selectRemoval && (p.used || p.choices.length) ? [remove] : [];
  });
}
// A selection describes a possible result, never a request to modify the live item.
export function preview(view: View, step: Step, selection: Selection = {}) {
  const { input } = view;
  const { variant = "Base", remove, ids = [], edge } = selection;
  const custom = selectedProgram(view, step, variant);
  const rule =
    custom ??
    actions.find((r) => r.id === step && !rolls.some((t) => t.id === step));
  const currency =
    custom?.name ??
    (variant === "Base" ? "" : variant + " ") + (rule?.name ?? "");
  const mode =
    custom?.change?.mode ??
    (custom ? undefined : specialized.find((x) => x.id === step)?.mode);
  const before = input?.installed ?? [];
  const after = [...before];
  let tiers = input?.tiers ?? [];
  let activeTags = input?.tags ?? [];
  const originalIndices: (number | null)[] = before.map((_, i) => i);
  const rarity = !rule || rule.to === "Same" ? input?.rarity : rule.to;
  const values: number[] = [];
  let mass: number | null = null;
  const result = (reason = "", choices: Tier[] = []) => ({
    currency,
    reason,
    choices,
    before,
    originalIndices,
    after,
    values,
    rarity,
    used: reason ? 0 : 1,
    stop:
      reason ||
      (custom?.sequence
        ? "Rescan after the completed action."
        : mode
          ? "Verify " + mode + " in game and rescan before continuing."
          : ""),
    mass: reason ? null : mass,
    inputIds: custom?.inputs.map((i) => i.id) ?? [
      view.resources?.find((r) => r.name === currency)?.id ?? currency,
    ],
    inputs: custom?.inputs.map((i) => i.name) ?? [currency],
    selectRange: mode === "reroll",
    selectRemoval: mode === "replace" || mode === "remove",
  });
  if (
    !rule ||
    (!custom && view.retired?.includes("action:" + step)) ||
    (!supportsTechniques(
      view,
      specialized.find((x) => x.id === step)?.contract ?? "removal@1",
    ) &&
      !custom)
  )
    return result("Action unavailable in active knowledge.");
  if (custom?.rescan) return result(custom.rescan);
  if (
    custom
      ? custom.inputs.some((i) => excluded(view, i.name, i.id))
      : excluded(view, currency)
  )
    return result("Currency unavailable in active knowledge.");
  if (!input) return result(view.reason);
  const block = scopeBlock(view);
  if (block) return result(block);
  if (!rule.from.split(" or ").includes(input.rarity))
    return result(
      "Requires " + rule.from + " equipment. Received " + input.rarity + ".",
    );
  if (!custom && variant !== "Base") return result("No tier variant.");
  const sequence = custom?.sequence;
  if (sequence && custom) {
    if (!supportsTechniques(view, sequence.contract))
      return result("Action unavailable in active knowledge.");
    if (!permits(input, input.rarity, custom.to))
      return result("Unsupported rarity transition.");
    if (!custom.change) {
      const check = actionPool(view, step, variant);
      if (check.reason) return result(check.reason);
    }
  }

  if (custom?.change) {
    const p = actionPool(view, step, variant);
    if (p.reason) return result(p.reason);
    if (mode === "catalyst") return result();
    if (
      remove !== undefined &&
      !changeTargets(
        input,
        custom.change,
        custom.side,
        custom.protectedGroups,
      ).includes(before[remove]!)
    )
      return result("Protected or ineligible loss.");
  }
  if (mode === "reroll") {
    if (before.some((t) => t.bounds.length !== 1 || t.lines.length !== 1))
      return result("Linked or missing ranges · Divine preview unavailable.");
    if (!before.some((t) => t.bounds[0]![0] !== t.bounds[0]![1]))
      return result("No variable explicit rolls.");
    if (!edge) return result("Choose a roll example.");
    for (const [i, t] of before.entries()) {
      if (!canChange(t.group, custom?.protectedGroups)) {
        const previous = input.rolled[i]?.[0];
        if (previous === undefined) return result("Missing protected roll.");
        values.push(previous);
      } else values.push(rollExample(t.bounds[0]!, edge));
    }
    return result();
  }
  if (mode === "remove" || mode === "replace") {
    if (before.length < 2) return result("Last-affix removal unverified.");
    if (
      remove === undefined ||
      !Number.isInteger(remove) ||
      remove < 0 ||
      !before[remove]
    )
      return result("Choose the affix that was removed.");
    if (custom?.change?.sequential) {
      const options = replacementChoices(view, custom, before[remove]);
      if (!ids.length) return result("Choose a replacement.", options);
      const selected = options.find((t) => t.id === ids[0]);
      if (ids.length !== 1 || !selected)
        return result("Ineligible replacement.");
      after.splice(remove, 1);
      originalIndices.splice(remove, 1);
      after.push(selected);
      originalIndices.push(null);
      return result();
    }
    after.splice(remove, 1);
    const remaining = remainingPool(input, after);
    if (remaining.reason) return result(remaining.reason);
    originalIndices.splice(remove, 1);
    if (mode === "remove") return result();
    activeTags = [...remaining.tags];
    tiers = remaining.tiers;
  }
  const count = sequence?.count ?? 1;
  if (ids.length > count) return result("Too many additions.");
  for (let i = 0; i < count; i++) {
    const occupied = { Prefix: 0, Suffix: 0 };
    for (const t of after)
      if (
        !container(
          input,
          sequence && custom ? custom.to : input.rarity,
          t.group,
        )
      )
        occupied[t.side]++;
    const add = sequence?.follow ?? step;
    const replacement =
      !sequence && custom?.change?.mode === "replace"
        ? { ...custom }
        : undefined;
    if (replacement) {
      delete replacement.change;
      delete replacement.side;
    }
    const pool = actionPool(
      {
        ...view,
        ...(replacement ? { actions: [replacement] } : {}),
        blocked: after.map((t) => t.group),
        input: {
          ...input,
          occupied,
          installed: after,
          tiers,
          tags: activeTags,
          rarity: sequence && custom ? custom.to : input.rarity,
        },
      },
      add,
      sequence ? "Base" : variant,
    );
    if (pool.reason || pool.program?.rescan)
      return result(pool.reason || pool.program?.rescan);
    const choices = pool.rows.filter((t) =>
      t.adds.every((tag) => activeTags.includes(tag)),
    );
    if (!choices.length)
      return result(
        "No verified additions in this reference. Tag changes and floor exceptions are unresolved.",
      );
    if (!ids[i])
      return result(
        "Choose " +
          (count === 1
            ? "an outcome."
            : "affix " + (i + 1) + " of " + count + "."),
        choices,
      );
    const chosen = choices.find((t) => t.id === ids[i]);
    if (!chosen) return result("Ineligible modifier.");
    if (!sequence && count === 1 && !mode)
      mass = chance(
        pool,
        chosen.group,
        input.model,
        undefined,
        chosen.id,
      ).value;
    after.push(chosen);
    originalIndices.push(null);
  }
  return result();
}
