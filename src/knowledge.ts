import {
  interactionSchema,
  archetypeSchema,
  buildSchema,
  dependencies,
  supported,
  isBuildFact,
  resolveBuilds,
} from "./buildKnowledge";
import {
  recipeSchema,
  strategySchema,
  routeSeed,
  checkStrategy,
  compileRecipe,
} from "./routeData";
import { resourceNames } from "./resources";
import {
  compileAction,
  defaults,
  operations,
  type OperationRegistry,
  type Program,
} from "./actionPrograms";
import { z } from "zod";
import type { catalogue } from "./definitions";
import { release } from "./gameContext";
import type { Pool } from "./pools";

const text = z.string().trim().min(1).max(1024);
const strings = z.array(text);
const ranges = z.array(
  z.tuple([z.number(), z.number()]).refine(([lo, hi]) => lo <= hi),
);
const common = { id: text, requires: strings };
const modifier = {
  name: text,
  group: text,
  side: z.enum(["Prefix", "Suffix"]),
  level: z.int().positive(),
  tags: strings,
};
const definition = z
  .strictObject({
    ...modifier,
    classes: strings.min(1),
    pattern: text,
    ranges,
    requiresArmour: z.boolean().optional(),
  })
  .refine((m) => m.pattern.split("#").length === m.ranges.length + 1);
const tier = z.strictObject({
  ...modifier,
  id: text,
  adds: strings,
  rules: z.array(z.tuple([text, z.boolean()])).min(1),
  lines: strings.min(1),
  bounds: ranges,
  weight: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("unknown") }),
    z.strictObject({
      kind: z.literal("confirmed"),
      value: z.number().nonnegative(),
    }),
  ]),
});

const entity = z.discriminatedUnion("kind", [
  interactionSchema,
  archetypeSchema,
  buildSchema,
  recipeSchema,
  strategySchema,
  z.strictObject({
    ...common,
    kind: z.literal("action"),
    id: z.string().regex(/^action:[A-Za-z0-9_-]+(:Greater|:Perfect)?$/),
    name: text,
    from: z.enum(["Normal", "Magic", "Rare"]),
    conditions: z.strictObject({
      level: z.int().positive(),
      categories: strings,
      tags: strings,
    }),
    costs: strings.min(1).max(32),
    effects: z
      .array(z.strictObject({ op: text, value: z.union([text, z.number()]) }))
      .min(1)
      .max(8),
  }),
  z.strictObject({
    ...common,
    kind: z.literal("base"),
    name: text,
    category: text,
    defence: text.optional(),
    tags: strings,
  }),
  z.strictObject({
    ...common,
    kind: z.literal("modifier"),
    definition: definition.optional(),
    tier: tier.optional(),
  }),
  z.strictObject({ ...common, kind: z.literal("currency"), name: text }),
  z.strictObject({ ...common, kind: z.literal("tag"), name: text }),
]);
export type Entity = z.infer<typeof entity>;
export const facts = z.array(entity);
export const tagId = (tag: string) => "tag:" + tag;
export function seed(
  book: typeof catalogue,
  pool: Pool,
  currencies: Map<string, string>,
): Entity[] {
  const rows = new Map<string, Entity>();
  function add(row: Entity) {
    if (rows.has(row.id)) throw Error("Duplicate seed ID " + row.id);
    rows.set(row.id, row);
  }
  const key = (b: { category: string; name: string }) =>
    "base:" + b.category + ":" + b.name;
  for (const b of book.bases)
    add({
      kind: "base",
      id: key(b),
      requires: [],
      name: b.name,
      category: b.category,
      defence: b.defence,
      tags: [],
    });
  // Legacy exports lack IDs for colliding display names. Preserve their existing unavailable state.
  const counts = new Map<string, number>();
  for (const b of pool.bases) counts.set(key(b), (counts.get(key(b)) ?? 0) + 1);
  for (const b of pool.bases) {
    const id = key(b);
    if (counts.get(id) !== 1) continue;
    const existing = rows.get(id);
    if (existing?.kind === "base") existing.tags = b.tags;
    else
      add({
        kind: "base",
        id,
        requires: [],
        name: b.name,
        category: b.category,
        tags: b.tags,
      });
  }
  const modKey = (m: { group: string; name: string }) =>
    "mod:" + m.group + ":" + m.name;
  for (const d of book.mods)
    add({ kind: "modifier", id: modKey(d), requires: [], definition: d });
  for (const input of pool.mods) {
    const t = tier.parse(input);
    const row = rows.get(modKey(t));
    if (row?.kind === "modifier" && !row.tier) row.tier = t;
    else add({ kind: "modifier", id: "tier:" + t.id, requires: [], tier: t });
  }
  for (const [id, name] of new Map([...resourceNames, ...currencies]))
    add({ kind: "currency", id, name, requires: [] });
  for (const row of rows.values())
    for (const name of tags(row))
      if (!rows.has(tagId(name)))
        add({ kind: "tag", name, id: tagId(name), requires: [] });
  return withActions(facts.parse([...rows.values()]));
}
// Bootstrap snapshots created before actions were a first-class entity.
export function withActions(rows: Entity[]): Entity[] {
  if (!rows.some((row) => row.kind === "strategy" || row.kind === "recipe"))
    rows = [...rows, ...routeSeed()];
  if (rows.some((row) => row.kind === "action")) return rows;
  const ids = new Map(
    rows.flatMap((r) =>
      r.kind === "currency" ? [[r.name, r.id] as const] : [],
    ),
  );
  return [
    ...rows,
    ...defaults.flatMap((row) => {
      const id = ids.get(row.name);
      return id
        ? [{ ...row, kind: "action" as const, requires: [], costs: [id] }]
        : [];
    }),
  ];
}
function tags(row: Entity) {
  if (row.kind === "archetype") return row.slots.flatMap((s) => s.tags);
  if (row.kind === "action") return row.conditions.tags;
  if (row.kind === "base") return row.tags;
  if (row.kind !== "modifier") return [];
  const t = row.tier;
  return [
    ...(row.definition?.tags ?? []),
    ...(t?.tags ?? []),
    ...(t?.adds ?? []),
    ...(t?.rules.map(([tag]) => tag) ?? []),
  ];
}
export function resolveKnowledge(
  rows: Entity[],
  removed: ReadonlySet<string>,
  pool: Pool,
  revision: string,
  registry: OperationRegistry = operations,
) {
  const index = new Map<string, Entity>(),
    unique = new Set<string>();
  function claim(key: string) {
    if (unique.has(key)) throw Error("Conflicting identity " + key);
    unique.add(key);
  }
  for (const row of rows) {
    claim("id:" + row.id);
    index.set(row.id, row);
    if (row.kind === "tag" && row.id !== tagId(row.name))
      throw Error("Invalid tag identity");
    if (row.kind === "base") {
      if (!row.defence && !row.tags.length) throw Error("Empty base");
      claim("base:" + row.category + ":" + row.name);
    }
    if (row.kind === "action") claim("action:" + row.name);
    if (row.kind === "currency") claim("currency:" + row.name);
    if (row.kind === "modifier") {
      const { tier: t, definition: d } = row;
      if (!t && !d) throw Error("Empty modifier");
      if (t) claim("tier:" + t.id);
      if (d) claim("mod:" + d.group + ":" + d.name);
      if (
        t &&
        d &&
        (t.side !== d.side ||
          t.name !== d.name ||
          t.group !== d.group ||
          t.level !== d.level)
      )
        throw Error("Conflicting modifier");
    }
  }
  const disabled = new Set(removed);
  const retired = new Set(removed),
    done = new Set<string>(),
    path = new Set<string>();
  function visit(id: string) {
    if (done.has(id)) return;
    const row = index.get(id);
    if (!row || path.has(id)) throw Error("Missing or cyclic dependency " + id);
    path.add(id);
    if (!supported(row)) disabled.add(id);
    for (const tag of tags(row))
      if (index.get(tagId(tag))?.kind !== "tag")
        throw Error("Missing tag " + tag);
    for (const ref of [
      ...row.requires,
      ...dependencies(row),
      ...(row.kind === "action" ? row.costs : []),
      ...tags(row).map(tagId),
    ]) {
      visit(ref);
      if (isBuildFact(index.get(ref)!) && !isBuildFact(row))
        throw Error("Mechanics cannot require build evidence");
      if (disabled.has(ref)) disabled.add(id);
      if (retired.has(ref)) retired.add(id);
    }
    path.delete(id);
    done.add(id);
  }
  for (const id of index.keys()) visit(id);
  const actions: Program[] = [];
  for (const row of rows)
    if (row.kind === "action") {
      const program = compileAction(
        row,
        (id) => {
          const input = index.get(id);
          if (input?.kind !== "currency")
            throw Error("Invalid action cost " + id);
          return input.name;
        },
        registry,
      );
      if (!retired.has(row.id)) actions.push(program);
    }
  const book: typeof catalogue = { bases: [], mods: [] };
  const active: Pool = {
    ...pool,
    revision,
    patch: release.patch,
    bases: [],
    mods: [],
  };
  const currencies = new Map<string, string>(),
    blocked = new Set<string>(),
    blockedBases = new Set<string>();
  for (const row of rows) {
    if (retired.has(row.id)) {
      if (row.kind === "currency") blocked.add(row.name);
      if (row.kind === "base") blockedBases.add(row.category + ":" + row.name);
      continue;
    }
    if (row.kind === "currency") currencies.set(row.id, row.name);
    if (row.kind === "base") {
      const { name, category, defence, tags } = row;
      if (defence) book.bases.push({ name, category, defence });
      if (tags.length) active.bases.push({ name, category, tags });
    }
    if (row.kind === "modifier") {
      if (row.definition) {
        const { requiresArmour, ...definition } = row.definition;
        book.mods.push(
          requiresArmour === undefined
            ? definition
            : { ...definition, requiresArmour },
        );
      }
      if (row.tier) active.mods.push(row.tier);
    }
  }
  const knownActions = new Set(
    rows.filter((r) => r.kind === "action").map((r) => r.id),
  );
  const knownInputs = new Set(
    rows.filter((r) => r.kind === "currency").map((r) => r.id),
  );
  const programs = new Map(actions.map((a) => [a.id, a]));
  const strategies = rows.filter((r) => r.kind === "strategy");
  if (strategies.length > 1) throw Error("Ambiguous active strategy");
  const groups = new Set(
    rows.flatMap((r) =>
      r.kind === "modifier"
        ? [r.tier?.group, r.definition?.group].filter((g): g is string => !!g)
        : [],
    ),
  );
  const liveGroups = new Set(
    [...active.mods, ...book.mods].map((m) => m.group),
  );
  for (const s of strategies) checkStrategy(s, groups, knownActions);
  const strategy =
    strategies.find(
      (s) =>
        !retired.has(s.id) &&
        s.goals.every((g) => g.groups.some((id) => liveGroups.has(id))),
    ) ?? null;
  const recipes = rows
    .filter((r) => r.kind === "recipe")
    .flatMap((r) => {
      const compiled = compileRecipe(
        r,
        knownActions,
        knownInputs,
        programs,
        currencies,
      );
      return retired.has(r.id) ? [] : [compiled];
    });
  return {
    builds: resolveBuilds(index, disabled, groups, liveGroups),
    strategy,
    recipes,
    actions,
    book,
    pool: active,
    currencies,
    blocked,
    blockedBases,
    retired,
  };
}
export type ActiveKnowledge = ReturnType<typeof resolveKnowledge>;
