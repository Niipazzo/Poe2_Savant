import { capacity } from "./identities";
import { release, scopeError } from "./gameContext";
import type { Advice } from "./techniques";
import type { View } from "./actionPools";
import { exchangeLeague } from "./prices";
import { resourceId, direction, sides } from "./resources";
import content from "./bundledCrafting.json" with { type: "json" };

type Step = {
  ids?: string[][];
  actionIds?: (string | null)[];
  blocked?: string;
  rarity: string;
  count?: number;
  instruction: string;
  // Alternatives, each a complete set of consumed inputs.
  choices: string[][];
};
type Recipe = {
  version?: number;
  priority?: number;
  quick?: number;
  slots?: "open" | "full";
  mark?: "upgrade" | "suffix";
  double?: boolean;
  tie?: boolean;
  parallel?: boolean;
  stopAt?: string[];
  recovery?: string;
  id: string;
  title: string;
  goal: string;
  source: string;
  reason?: string;
  base?: string;
  required?: string;
  category?: string;
  minimum?: number;
  speed?: number;
  resistance?: boolean;
  guard?: "isolated" | "lowest" | "desecrated" | "mark";
  stop?: string;
  steps: Step[];
};
const isolatedSides = new Map(
  sides.flatMap((side) =>
    ["Annulment", "Erasure"].map(
      (effect) =>
        [
          resourceId("Omen of " + direction(side) + " " + effect),
          side,
        ] as const,
    ),
  ),
);
export const library = (content.recipes as Recipe[]).map((r) => ({
  ...r,
  patch: release.patch,
  revision: r.version ?? 1,
  league: exchangeLeague,
}));
export type Entry = (typeof library)[number];
export function availableRecipes(
  unavailable: readonly string[] = [],
  resolved?: Entry[],
) {
  if (resolved) return [...resolved, ...library.filter((r) => r.reason)];
  if (!unavailable.length) return library;
  return library.flatMap((recipe) => {
    const steps = recipe.steps.map((step) => ({
      ...step,
      choices: step.choices.filter((choice) =>
        choice.every((name) => !unavailable.includes(name)),
      ),
    }));
    return steps.some(
      (s, i) => !s.choices.length && recipe.steps[i]!.choices.length,
    )
      ? []
      : [{ ...recipe, steps }];
  });
}
export type Match = { id: string; step: number; options: Advice["rows"] };
export function requirements(r: Entry) {
  return [
    r.base ?? r.category,
    r.minimum && "iLvl " + r.minimum + "+",
    r.speed && r.speed + "%+ movement speed",
    r.resistance && "elemental resistance",
    r.required && "cast speed",
    r.slots === "open" && "open slot",
    r.slots === "full" && "six ordinary affixes",
    r.mark === "suffix" && "ordinary suffix",
    r.guard === "isolated" && "one affix on the chosen side",
    r.guard === "lowest" && "unique lowest level",
    r.guard === "desecrated" && "one desecrated affix",
    [...new Set(r.steps.map((s) => s.rarity))].join(" or "),
  ]
    .filter(Boolean)
    .join(" · ");
}
export function matchRecipes(view?: View, advice?: Advice): Match[] {
  const input = view?.input;
  if (!input || !advice || view.preview || advice.preview || scopeError(input))
    return [];
  const { installed, rarity, restriction } = input;
  const speed = installed.findIndex((t) => t.group === "MovementVelocity");
  const resist = installed.some((t) =>
    ["FireResistance", "ColdResistance", "LightningResistance"].includes(
      t.group,
    ),
  );
  const max = capacity(input, rarity);
  const total = max.Prefix + max.Suffix;
  const out: Match[] = [];
  for (const recipe of availableRecipes(view?.unavailable, view?.recipes)) {
    if (
      (recipe.slots === "open" &&
        input.occupied.Prefix + input.occupied.Suffix >= total) ||
      (recipe.slots === "full" &&
        input.occupied.Prefix + input.occupied.Suffix !== total) ||
      recipe.stopAt?.includes(rarity) ||
      recipe.reason ||
      (recipe.category && recipe.category !== input.category) ||
      (recipe.base && recipe.base !== input.base) ||
      (recipe.minimum && input.level < recipe.minimum)
    )
      continue;
    if (
      (recipe.speed && (input.rolled[speed]?.[0] ?? 0) < recipe.speed) ||
      (recipe.resistance && !resist) ||
      (recipe.required && !installed.some((t) => t.group === recipe.required))
    )
      continue;
    if (
      recipe.guard === "desecrated"
        ? restriction !== "Desecrated"
        : !!restriction &&
          !(recipe.guard === "mark" && restriction === "Desecrated")
    )
      continue;
    if (
      recipe.guard === "lowest" &&
      installed.filter(
        (t) => t.level === Math.min(...installed.map((x) => x.level)),
      ).length !== 1
    )
      continue;
    const step = recipe.steps.findIndex(
      (s) =>
        s.rarity === rarity &&
        (s.count === undefined || s.count === installed.length),
    );
    if (step < 0) continue;
    const current = recipe.steps[step]!;
    if (current.blocked) continue;
    const options = current.choices.flatMap((names, index) => {
      const ids = current.ids?.[index] ?? names.map(resourceId);
      const action = current.actionIds?.[index];
      if (
        recipe.guard === "isolated" &&
        !sides.some(
          (side) =>
            input.occupied[side] === 1 &&
            isolatedSides.get(ids[1] ?? "") === side,
        )
      )
        return [];

      if (
        recipe.double &&
        names.length === 2 &&
        input.occupied.Prefix < max.Prefix &&
        input.occupied.Suffix < max.Suffix
      )
        return [];
      const row = advice.rows.find(
        (r) =>
          r.kind !== "Check" &&
          (!action || r.actionId === action) &&
          r.inputs.length === names.length &&
          ids.every((id, i) => r.inputs[i]!.id === id),
      );
      return row ? [row] : [];
    });
    if (options.length) out.push({ id: recipe.id, step, options });
  }
  return out;
}
// Only reviewed, immutable definitions can be exchanged before the Studio validator.
export function encodeRecipe(recipe: Entry) {
  if (recipe.reason) throw Error("Inactive recipe.");
  return JSON.stringify(recipe, null, 2);
}
export function decodeRecipe(text: string, source = library) {
  if (text.length > 64000) throw Error("Recipe exceeds 64,000 characters.");
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    throw Error("Invalid recipe JSON.");
  }
  if (!input || typeof input !== "object" || !("id" in input))
    throw Error("Recipe ID missing.");
  const recipe = source.find((r) => r.id === input.id);
  if (!recipe || recipe.reason) throw Error("Unknown or inactive recipe.");
  if (!("patch" in input) || input.patch !== recipe.patch)
    throw Error("Incompatible patch.");
  // JSON object keys may be reordered by the editor. Ordered arrays are significant.
  function sameDefinition(a: unknown, b: unknown): boolean {
    if (a === b) return true;
    if (
      !a ||
      !b ||
      typeof a !== "object" ||
      typeof b !== "object" ||
      Array.isArray(a) !== Array.isArray(b)
    )
      return false;
    return (
      Object.keys(a).length === Object.keys(b).length &&
      Object.entries(a).every(
        ([key, value]) =>
          Object.hasOwn(b, key) &&
          sameDefinition(value, (b as Record<string, unknown>)[key]),
      )
    );
  }
  if (!sameDefinition(recipe, input))
    throw Error(
      "Definition differs from the reviewed version. Check the revision, fields and step order.",
    );
  return recipe;
}

export function recipeMismatch(
  r: Entry,
  input: View["input"] | undefined,
  block: string,
  advice?: Advice,
) {
  const step = r.steps.find(
    (s) =>
      s.rarity === input?.rarity &&
      (s.count === undefined || s.count === input?.installed.length),
  );
  if (input && r.stopAt?.includes(input.rarity))
    return r.stop ?? "Stop and reassess.";
  if (step?.blocked) return step.blocked;
  if (block || !input) return block;
  if (r.category && r.category !== input.category)
    return (
      "Requires " + r.category + ". The last scan was " + input.category + "."
    );
  if (r.base && r.base !== input.base) return "Requires " + r.base + ".";
  if (r.minimum && input.level < r.minimum)
    return (
      "Item level " +
      input.level +
      " is below this recipe’s target of " +
      r.minimum +
      "."
    );
  if (!r.steps.some((s) => s.rarity === input.rarity))
    return "No " + input.rarity + " step in this recipe. Stop and reassess.";
  if (r.speed) {
    const speed =
      input.rolled[
        input.installed.findIndex((t) => t.group === "MovementVelocity")
      ]?.[0] ?? 0;
    if (speed < r.speed)
      return (
        "Requires " +
        r.speed +
        "% movement speed. This scan has " +
        speed +
        "%."
      );
  }
  if (r.tie)
    return (
      advice?.limits.filter((l) => l.includes("Whittling tie")).join(" ") ||
      "No additional isolated target. Compare Whittling alone or a single Erasure omen."
    );
  if (r.guard === "lowest")
    return "A unique eligible lowest-level modifier could not be verified.";
  if (r.guard === "isolated")
    return "A safe, isolated removal could not be verified.";
  const names = r.steps.flatMap((s) => s.choices.flat());
  return (
    advice?.limits.find((l) => names.some((n) => l.startsWith(n + " ·"))) ?? ""
  );
}

export function orderRecipes(matches: ReadonlyMap<string, unknown>) {
  const priority = (entry: Entry) =>
    matches.has(entry.id) ? 0 : entry.reason ? 2 : 1;
  return (a: Entry, b: Entry) => priority(a) - priority(b);
}
