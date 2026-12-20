import { scoreGoals, fitsProfile, type BuildSelection } from "./decisions";
import { z } from "zod";
import { release, type GameContext } from "./gameContext";
import { zeroWeight, type PoolView } from "./pools";
import type { Entity } from "./knowledge";

const text = z.string().trim().min(1).max(256);
const refs = z.array(text).max(64);
const common = {
  id: text,
  name: text,
  requires: refs,
  league: text,
  patch: text,
  gameBuild: text,
  evidence: z.strictObject({
    source: z.url({ protocol: /^https$/ }),
    checked: z.iso.date(),
    verified: z.boolean(),
  }),
};
export const interactionSchema = z.strictObject({
  ...common,
  kind: z.literal("interaction"),
  valid: z.boolean(),
});
const stat = z.strictObject({
  group: text,
  alternatives: refs.optional(),
  minimum: z.number().optional(),
});
const preference = z.strictObject({
  all: z
    .array(stat)
    .min(1)
    .max(8)
    .refine((a) => new Set(a.map((s) => s.group)).size === a.length),
  weight: z.number().positive().max(1000),
});
export const archetypeSchema = z.strictObject({
  ...common,
  kind: z.literal("archetype"),
  interactions: refs,
  slots: z
    .array(
      z.strictObject({
        category: text,
        tags: refs,
        minimumLevel: z.int().positive(),
        preferences: z.array(preference).min(1).max(64),
      }),
    )
    .min(1)
    .max(32),
});
export const buildSchema = z.strictObject({
  ...common,
  kind: z.literal("build"),
  archetype: text,
  interactions: refs,
  profile: z
    .strictObject({ stage: text, budget: z.number().nonnegative(), unit: text })
    .optional(),
  popularity: z.number().min(0).max(1).optional(),
  viability: z.discriminatedUnion("state", [
    z.strictObject({ state: z.literal("active") }),
    z.strictObject({
      state: z.literal("nerfed"),
      factor: z.number().positive().lt(1),
    }),
    z.strictObject({ state: z.literal("ignored") }),
  ]),
});
export function dependencies(row: Entity) {
  if (row.kind === "build") return [row.archetype, ...row.interactions];
  return row.kind === "archetype" ? row.interactions : [];
}
export function isBuildFact(
  row: Entity,
): row is Extract<Entity, { kind: "build" | "interaction" | "archetype" }> {
  return (
    row.kind === "interaction" ||
    row.kind === "archetype" ||
    row.kind === "build"
  );
}
export function supported(row: Entity, scope = release) {
  if (!isBuildFact(row)) return true;
  return (
    (row.kind !== "interaction" || row.valid) &&
    (row.kind !== "build" || row.viability.state !== "ignored") &&
    row.evidence.verified &&
    row.gameBuild === scope.build &&
    row.patch === scope.patch &&
    row.league === scope.league
  );
}
export function buildRequirements(row: Extract<Entity, { kind: "archetype" }>) {
  return row.slots.flatMap((slot) =>
    slot.preferences.flatMap((p) =>
      p.all.map((s) => [s.group, ...(s.alternatives ?? [])]),
    ),
  );
}
export function goalsAvailable(goals: string[][], live: ReadonlySet<string>) {
  return goals.every((goal) => goal.some((group) => live.has(group)));
}
export function resolveBuilds(
  index: Map<string, Entity>,
  disabled: Set<string>,
  known: Set<string>,
  live: Set<string>,
) {
  for (const row of index.values()) {
    if (row.kind !== "archetype" && row.kind !== "build") continue;
    for (const id of row.interactions) {
      const ref = index.get(id);
      if (ref?.kind !== "interaction")
        throw Error("Invalid interaction reference");
    }
    if (row.kind === "archetype") {
      for (const slot of row.slots)
        for (const p of slot.preferences)
          for (const s of p.all)
            if (
              ![s.group, ...(s.alternatives ?? [])].every((x) => known.has(x))
            )
              throw Error("Unknown build modifier group");
    } else if (index.get(row.archetype)?.kind !== "archetype")
      throw Error("Invalid archetype reference");
  }
  return eligibleBuilds(index, disabled, live);
}
// Review can inspect incomplete proposals. Activation validates references first.
export function eligibleBuilds(
  index: Map<string, Entity>,
  disabled: ReadonlySet<string>,
  live: Set<string>,
) {
  return [...index.values()].flatMap((row) => {
    if (row.kind !== "build") return [];
    const archetype = index.get(row.archetype);
    if (
      archetype?.kind !== "archetype" ||
      disabled.has(row.id) ||
      disabled.has(archetype.id) ||
      !goalsAvailable(buildRequirements(archetype), live) ||
      row.viability.state === "ignored"
    )
      return [];
    return [
      {
        build: row,
        archetype,
        factor: row.viability.state === "nerfed" ? row.viability.factor : 1,
      },
    ];
  });
}

export function buildFit(
  builds: ReturnType<typeof resolveBuilds>,
  pool: PoolView,
  scope: GameContext,
  profile?: BuildSelection | null,
) {
  const input = pool.input;
  const targets = new Map<string, number>();
  const matches = builds
    .flatMap(({ build, archetype, factor }) => {
      if (
        !input ||
        (build.profile && !fitsProfile(build.profile, profile)) ||
        scope.error ||
        pool.revision !== scope.revision ||
        input.league !== scope.league ||
        input.patch !== scope.patch ||
        scope.build !== build.gameBuild ||
        scope.league !== build.league ||
        scope.patch !== build.patch
      )
        return [];
      const slots = archetype.slots.filter(
        (s) =>
          s.category === input.category &&
          input.level >= s.minimumLevel &&
          s.tags.every((t) => input.tags.includes(t)),
      );
      if (!slots.length) return [];
      const { score, missing: unmet } = scoreGoals(
        slots.flatMap((slot) => slot.preferences),
        factor,
        (s) =>
          input.installed.some(
            (t, i) =>
              [s.group, ...(s.alternatives ?? [])].includes(t.group) &&
              (s.minimum === undefined ||
                (input.rolled[i]?.[0] ?? -Infinity) >= s.minimum),
          ),
      );
      for (const { requirements: missing, weight } of unmet) {
        if (missing.length === 1) {
          for (const group of [
            missing[0]!.group,
            ...(missing[0]!.alternatives ?? []),
          ])
            if (
              !pool.blocked.includes(group) &&
              input.tiers.some(
                (t) =>
                  t.group === group &&
                  t.level <= input.level &&
                  !zeroWeight(t) &&
                  (missing[0]!.minimum === undefined ||
                    Math.max(...(t.bounds[0] ?? [])) >= missing[0]!.minimum),
              )
            )
              targets.set(group, (targets.get(group) ?? 0) + weight);
        }
      }
      return [
        {
          id: build.id,
          name: build.name,
          archetype: archetype.name,
          score,
          missing: unmet.flatMap((x) =>
            x.requirements.map((s) => [s.group, ...(s.alternatives ?? [])]),
          ),
          state: build.viability.state,
          evidence: build.evidence,
          popularity: build.popularity,
        },
      ];
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return {
    matches,
    targets: [...targets]
      .map(([group, weight]) => ({ group, weight }))
      .sort((a, b) => b.weight - a.weight || a.group.localeCompare(b.group)),
  };
}
export type BuildFit = ReturnType<typeof buildFit>;
