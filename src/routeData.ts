import { release } from "./gameContext";
import { z } from "zod";
import { starter, type Strategy } from "./strategyRules";
import { library, type Entry } from "./recipes";
import { resourceId } from "./resources";
import { defaults, type Program } from "./actionPrograms";

const text = z.string().trim().min(1).max(1024);
const positive = z.int().positive();
const list = z.array(text).max(128);
const common = {
  priority: z.int().min(-100).max(100).optional(),
  id: text,
  requires: list,
  revision: positive,
};
const rarity = text;
export const strategySchema = z.strictObject({
  ...common,
  kind: z.literal("strategy"),
  name: text,
  category: text,
  minimumLevel: positive,
  goals: z
    .array(
      z.strictObject({
        id: text,
        label: text,
        groups: list.min(1),
        minimum: z.number().nonnegative(),
        unit: z.string().max(12),
      }),
    )
    .min(1)
    .max(32),
  rules: z
    .array(
      z.strictObject({
        rarity,
        met: list,
        missing: list,
        open: z.enum(["Prefix", "Suffix"]).optional(),
        action: text.optional(),
        outcome: z.enum([
          "progress",
          "success",
          "partial",
          "failure",
          "unknown",
        ]),
        reason: text,
      }),
    )
    .min(1)
    .max(64),
});
export const recipeSchema = z.strictObject({
  ...common,
  kind: z.literal("recipe"),
  category: text.optional(),
  guard: z.enum(["protect", "isolated"]).optional(),
  title: text,
  goal: text,
  minimum: positive,
  speed: positive.optional(),
  stop: text,
  stopAt: z.array(rarity).max(3),
  recovery: z.strictObject({
    onUnavailable: z.enum(["compare", "stop"]),
    reason: text,
  }),
  steps: z
    .array(
      z.strictObject({
        rarity,
        count: z.int().min(0).max(6).optional(),
        instruction: text,
        alternatives: z
          .array(z.strictObject({ action: text.optional(), inputs: list }))
          .min(1)
          .max(256),
      }),
    )
    .min(1)
    .max(32),
});
type RecipeRecord = z.infer<typeof recipeSchema>;
const templates = library.filter((r) => !r.reason);
const actions = new Map(defaults.map((a) => [a.name, a.id]));
// Convert curated labels to stable IDs once, at the import boundary.
export function routeSeed(): (Strategy | RecipeRecord)[] {
  return [
    starter,
    ...templates.map((recipe) =>
      recipeSchema.parse({
        kind: "recipe",
        id: "recipe:" + recipe.id,
        requires: [],
        revision: recipe.revision,
        title: recipe.title,
        goal: recipe.goal,
        minimum: recipe.minimum ?? 1,
        speed: recipe.speed,
        stop: recipe.stop,
        stopAt: recipe.steps.some((s) => s.rarity === "Rare") ? [] : ["Rare"],
        recovery: {
          onUnavailable: "compare",
          reason:
            "Stop and reassess. No verified alternative remains for this step.",
        },
        steps: recipe.steps.map((step) => ({
          rarity: step.rarity,
          count: step.count,
          instruction: step.instruction,
          alternatives: step.choices.map((names) => {
            const action = actions.get(names[0]!);
            return {
              ...(action ? { action } : {}),
              inputs: names.slice(action ? 1 : 0).map((n) => resourceId(n)),
            };
          }),
        })),
      }),
    ),
  ];
}
export function checkStrategy(
  strategy: Strategy,
  groups: Set<string>,
  actions: Set<string>,
) {
  const goals = new Set(strategy.goals.map((g) => g.id));
  if (goals.size !== strategy.goals.length) throw Error("Duplicate goal");
  for (const g of strategy.goals)
    if (g.groups.some((group) => !groups.has(group)))
      throw Error("Unknown modifier group");
  for (const r of strategy.rules) {
    if (
      [...r.met, ...r.missing].some((id) => !goals.has(id)) ||
      r.met.some((id) => r.missing.includes(id))
    )
      throw Error("Invalid goal reference");
    if (
      (r.outcome === "progress") !== !!r.action ||
      (r.action && !actions.has(r.action))
    )
      throw Error("Invalid strategy action");
  }
}
export function usableRecipeAction(
  program: Program | undefined,
  rarity: string,
) {
  return !!program && !program.rescan && program.from === rarity;
}
export function compileRecipe(
  record: RecipeRecord,
  knownActions: Set<string>,
  knownInputs: Set<string>,
  programs: Map<string, Program>,
  currencies: Map<string, string>,
): Entry {
  const template = templates.find((r) => "recipe:" + r.id === record.id);
  if (!template) {
    if (
      !/^recipe:[a-zA-Z0-9_-]+$/.test(record.id) ||
      !record.category ||
      !record.stopAt.length ||
      library.some((r) => r.id === record.id.slice(7))
    )
      throw Error("New recipe needs an independent ID, class and stop rule");
    const seen = new Set<string>();
    for (const s of record.steps) {
      const key = s.rarity + ":" + s.count;
      if (seen.has(key) || record.stopAt.includes(s.rarity))
        throw Error("Unreachable recipe step");
      seen.add(key);
      for (const a of s.alternatives) {
        const p = a.action && programs.get(a.action);
        if (
          !a.action ||
          a.inputs.length ||
          (p && (p.rescan || p.from !== s.rarity || p.change))
        )
          throw Error("Unsafe recipe action");
      }
    }
  }
  const { revision, title, goal, minimum, stop, recovery } = record;
  const steps = record.steps.map((step) => {
    const { rarity, count, instruction } = step;
    const choices: string[][] = [],
      ids: string[][] = [],
      actionIds: (string | null)[] = [];
    for (const alt of step.alternatives) {
      if (
        (!alt.action && !alt.inputs.length) ||
        alt.inputs.some((id) => !knownInputs.has(id)) ||
        (alt.action && !knownActions.has(alt.action))
      )
        throw Error("Unknown recipe dependency");
      const program = alt.action ? programs.get(alt.action) : undefined;
      if (alt.action && !usableRecipeAction(program, rarity)) continue;
      const keys = [...(program?.inputs.map((i) => i.id) ?? []), ...alt.inputs];
      if (keys.some((id) => !currencies.has(id))) continue;
      ids.push(keys);
      choices.push(keys.map((id) => currencies.get(id)!));
      actionIds.push(alt.inputs.length ? null : (alt.action ?? null));
    }
    return {
      rarity,
      ...(count === undefined ? {} : { count }),
      instruction,
      choices,
      ids,
      actionIds,
      ...(!choices.length ||
      (recovery.onUnavailable === "stop" &&
        choices.length !== step.alternatives.length)
        ? {
            blocked:
              "Required action or currency unavailable. " + recovery.reason,
          }
        : {}),
    };
  });
  return {
    ...(template ?? {
      id: record.id.slice(7),
      source: "Reviewed knowledge",
      patch: release.patch,
      league: release.league,
      category: record.category!,
      ...(record.guard === "isolated" ? { guard: "isolated" as const } : {}),
    }),
    ...(record.priority === undefined ? {} : { priority: record.priority }),
    ...(record.speed ? { speed: record.speed } : {}),
    stopAt: record.stopAt,
    revision,
    title,
    goal,
    minimum,
    stop,
    recovery: recovery.reason,
    steps,
  };
}
