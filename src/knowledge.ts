import { selection, type Selection } from "./release";
import {
  interactionSchema,
  archetypeSchema,
  buildSchema,
  dependencies,
  supported,
  isBuildFact,
  resolveBuilds,
  eligibleBuilds,
  buildRequirements,
  goalsAvailable,
} from "./buildKnowledge";
import {
  recipeSchema,
  strategySchema,
  routeSeed,
  checkStrategy,
  compileRecipe,
  usableRecipeAction,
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
import { allowed, type Pool } from "./pools";

const text = z.string().trim().min(1).max(1024);
const strings = z.array(text);
const ranges = z.array(
  z.tuple([z.number(), z.number()]).refine(([lo, hi]) => lo <= hi),
);
import {
  techniqueContracts,
  validateContainers,
  supportedClasses,
  baseKey,
  type Acquisition,
  type CurrencyRef,
} from "./identities";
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
  provenance: z
    .strictObject({
      source: z.url({ protocol: /^https$/ }),
      revision: z.int().positive(),
      permission: z.literal("private-local"),
      checked: z.iso.date(),
      scope: z.strictObject({
        league: text,
        patch: text,
        build: text,
        version: text,
      }),
    })
    .optional(),
  weight: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("unknown") }),
    z
      .strictObject({
        kind: z.literal("estimated"),
        value: z.number().nonnegative(),
        samples: z.int().positive(),
        method: text,
        interval: z.tuple([z.number().nonnegative(), z.number().nonnegative()]),
      })
      .refine((w) => w.interval[0] <= w.value && w.value <= w.interval[1]),
    z.strictObject({
      kind: z.literal("confirmed"),
      value: z.number().nonnegative(),
    }),
  ]),
});

const entity = z.discriminatedUnion("kind", [
  z.strictObject({
    ...common,
    kind: z.literal("class"),
    name: text,
    label: text.optional(),
    grammar: z.literal("equipment"),
    techniques: z
      .array(z.enum(techniqueContracts))
      .refine((v) => new Set(v).size === v.length)
      .optional(),
    states: z
      .array(
        z.strictObject({
          rarity: text,
          Prefix: z.int().min(0).max(12),
          Suffix: z.int().min(0).max(12),
          containers: z
            .array(
              z.strictObject({
                id: text,
                groups: strings.min(1),
                limit: z.int().min(1).max(12),
                requires: text.optional(),
              }),
            )
            .max(32)
            .optional(),
          named: z.boolean(),
          transitions: strings,
        }),
      )
      .max(32)
      .optional(),
    rareSlots: z.union([z.literal(2), z.literal(3)]),
  }),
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
    from: text,
    conditions: z.strictObject({
      level: z.int().positive(),
      categories: strings,
      tags: strings,
    }),
    costs: strings.min(1).max(32),
    sequence: z
      .strictObject({
        count: z.int().min(1).max(12),
        follow: text,
        contract: z.enum(["omen@1", "removal@1"]),
      })
      .optional(),
    coverage: z
      .strictObject({
        source: text,
        ids: strings.min(1),
        follow: z.strictObject({ tier: text, action: text }).optional(),
      })
      .optional(),
    effects: z
      .array(
        z.strictObject({
          op: text.regex(/^[a-z][a-z0-9._-]*$/i),
          version: z.int().positive().optional(),
          value: z.union([text, z.number()]),
        }),
      )
      .min(1)
      .max(8),
  }),
  z.strictObject({
    ...common,
    kind: z.literal("base"),
    label: text.optional(),
    name: text,
    category: text,
    defence: text.optional(),
    tags: strings,
  }),
  z.strictObject({
    ...common,
    kind: z.literal("modifier"),
    label: text.optional(),
    definition: definition.optional(),
    tier: tier.optional(),
  }),
  z.strictObject({
    ...common,
    kind: z.literal("currency"),
    priority: z.int().optional(),
    name: text,
    label: text.optional(),
  }),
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
// Supply class records to pre-identity inventories without changing their signed bytes.
export function withClasses(rows: Entity[]): Entity[] {
  const ids = new Set(rows.map((r) => r.id));
  return [
    ...rows,
    ...[...supportedClasses]
      .filter((name) => !ids.has("class:" + name))
      .map((name): Entity => ({
        kind: "class",
        id: "class:" + name,
        name,
        grammar: "equipment",
        techniques: [...techniqueContracts],
        rareSlots: name === "Jewels" ? 2 : 3,
        requires: [],
      })),
  ];
}
function requiredFacts(row: Entity, classId: (name: string) => string) {
  return [
    ...row.requires,
    ...(row.kind === "action" && row.sequence ? [row.sequence.follow] : []),
    ...(row.kind === "action" && row.coverage?.follow
      ? [row.coverage.follow.action]
      : []),
    ...(row.kind === "base" || row.kind === "strategy"
      ? [classId(row.category)]
      : []),
    ...dependencies(row),
    ...(row.kind === "build" && row.profile ? [row.profile.unit] : []),
    ...(row.kind === "recipe" && row.category ? [classId(row.category)] : []),
    ...(row.kind === "action" ? row.costs : []),
    ...tags(row).map(tagId),
  ];
}
function semanticGoals(row: Entity) {
  if (row.kind === "archetype") return buildRequirements(row);
  if (row.kind === "strategy") return row.goals.map((g) => g.groups);
  return [];
}
export function modifierGroups(row: Entity) {
  return row.kind === "modifier"
    ? [row.definition?.group, row.tier?.group].filter((g): g is string => !!g)
    : [];
}
// Semantic references affect a preview even when another tier or substitute survives.
// They are deliberately separate from mandatory retirement edges.
type InventoryScope = Pick<Selection, "game" | "capabilities">;
function reviewState(
  rows: Entity[],
  scope: InventoryScope,
  excluded: ReadonlySet<string>,
) {
  const index = new Map(rows.map((r) => [r.id, r]));
  const classes = new Map(
    rows.filter((r) => r.kind === "class").map((r) => [r.name, r.id]),
  );
  const disabled = new Set(excluded);
  const reverse = new Map<string, string[]>(),
    blockers = new Map<string, string[]>();
  const refs = (row: Entity) => requiredFacts(row, (x) => classes.get(x) ?? x);
  for (const row of rows) {
    if (!supported(row, scope.game)) disabled.add(row.id);
    for (const ref of refs(row)) {
      if (!index.has(ref) && isBuildFact(row)) disabled.add(ref);
      const list = reverse.get(ref) ?? [];
      list.push(row.id);
      reverse.set(ref, list);
    }
  }
  const propagate = () => {
    for (const id of disabled)
      for (const child of reverse.get(id) ?? []) disabled.add(child);
  };
  propagate();
  const live = new Set(
    rows.filter((r) => !disabled.has(r.id)).flatMap(modifierGroups),
  );
  for (const row of rows) {
    if (!goalsAvailable(semanticGoals(row), live)) disabled.add(row.id);
    if (row.kind === "build" && !scope.capabilities.includes("builds"))
      disabled.add(row.id);
  }
  propagate();
  for (const row of rows) {
    if (!isBuildFact(row) || !disabled.has(row.id)) continue;
    const causes = new Set<string>(),
      seen = new Set<string>();
    const visit = (id: string) => {
      if (seen.has(id)) return;
      seen.add(id);
      const x = index.get(id);
      if (
        !x ||
        excluded.has(id) ||
        !supported(x, scope.game) ||
        !goalsAvailable(semanticGoals(x), live)
      )
        causes.add(id);
      if (x) for (const ref of refs(x)) if (disabled.has(ref)) visit(ref);
    };
    visit(row.id);
    if (row.kind === "build" && !scope.capabilities.includes("builds"))
      causes.add("capability:builds");
    blockers.set(row.id, [...causes].sort());
  }
  const builds = eligibleBuilds(index, disabled, live)
    .map((x) => x.build.id)
    .sort();
  return { index, disabled, propagate, live, builds, blockers };
}
export function impactReview(
  before: Entity[],
  after: Entity[],
  changed: Set<string>,
  removed: ReadonlySet<string>,
  missing: ReadonlySet<string>,
) {
  return compareInventory(before, after, changed, removed, missing).impact;
}
export function compareInventory(
  before: Entity[],
  after: Entity[],
  changed: Set<string>,
  removed: ReadonlySet<string>,
  missing: ReadonlySet<string>,
  parent: InventoryScope = selection,
  candidate: InventoryScope = selection,
  priorRemoved: ReadonlySet<string> = new Set(),
) {
  const rows = [...before, ...after];
  const groups = new Map<string, Set<string>>(),
    tiers = new Map<string, string>();
  for (const row of rows) {
    for (const g of modifierGroups(row)) {
      if (!groups.has(g)) groups.set(g, new Set());
      groups.get(g)!.add(row.id);
    }
    if (row.kind === "modifier" && row.tier) tiers.set(row.tier.id, row.id);
  }

  const classes = new Map(
    rows.filter((r) => r.kind === "class").map((r) => [r.name, r.id]),
  );
  const edges = new Map<string, Set<string>>();
  for (const row of rows) {
    const depend = (ref: string) => {
      if (!edges.has(ref)) edges.set(ref, new Set());
      edges.get(ref)!.add(row.id);
    };
    const group = (g: string) => {
      for (const key of groups.get(g) ?? []) depend(key);
    };
    for (const goal of semanticGoals(row)) for (const g of goal) group(g);
    if (row.kind === "archetype")
      for (const slot of row.slots)
        depend(classes.get(slot.category) ?? slot.category);
    if (row.kind === "class")
      for (const state of row.states ?? [])
        for (const container of state.containers ?? [])
          for (const g of container.groups) group(g);
    if (row.kind === "action") {
      for (const name of row.conditions.categories)
        depend(classes.get(name) ?? name);
      for (const effect of row.effects) {
        if (
          (effect.op === "force" || effect.op === "protect") &&
          typeof effect.value === "string"
        )
          group(effect.value);
        if (effect.op === "place")
          for (const candidate of rows)
            if (
              candidate.kind === "class" &&
              candidate.states?.some((s) =>
                s.containers?.some((c) => c.id === effect.value),
              ) &&
              (!row.conditions.categories.length ||
                row.conditions.categories.some(
                  (x) => x === candidate.id || x === candidate.name,
                ))
            )
              depend(candidate.id);
      }
      for (const tier of [
        ...(row.coverage?.ids ?? []),
        row.coverage?.follow?.tier,
      ])
        if (tier && tiers.has(tier)) depend(tiers.get(tier)!);
    }
    const optional =
      row.kind === "recipe"
        ? row.steps.flatMap((s) =>
            s.alternatives.flatMap((a) => [
              ...a.inputs,
              ...(a.action ? [a.action] : []),
            ]),
          )
        : row.kind === "strategy"
          ? row.rules.flatMap((r) => (r.action ? [r.action] : []))
          : [];
    for (const ref of [
      ...requiredFacts(row, (x) => classes.get(x) ?? x),
      ...optional,
    ])
      depend(ref);
  }
  function paths(roots: ReadonlySet<string>) {
    const parents = new Map<string, string | null>();
    for (const id of roots) parents.set(id, null);
    for (const id of parents.keys())
      for (const child of edges.get(id) ?? [])
        if (!parents.has(child)) parents.set(child, id);
    return parents;
  }
  const source = reviewState(before, parent, priorRemoved);
  const {
    index,
    disabled: unavailable,
    live,
    propagate,
    builds: next,
    blockers,
  } = reviewState(after, candidate, removed);
  const builds = { before: source.builds, after: next };
  const previous = source.index;
  const scopeChanges = new Set<string>();
  for (const row of after) {
    const old = previous.get(row.id);
    if (
      isBuildFact(row) &&
      old &&
      supported(old, parent.game) !== supported(row, candidate.game)
    )
      scopeChanges.add(row.id);
  }
  const scopePaths = paths(scopeChanges);
  const affected = paths(changed),
    unresolved = paths(missing);
  for (const [id, p] of scopePaths) affected.set(id, p);
  for (const id of [...builds.before, ...builds.after]) {
    if (
      builds.before.includes(id) !== builds.after.includes(id) &&
      !affected.has(id)
    )
      affected.set(id, null);
  }
  const programs = new Map<string, Program>();
  for (const row of after)
    if (row.kind === "action" && !removed.has(row.id)) {
      try {
        programs.set(
          row.id,
          compileAction(row, (id) => id),
        );
      } catch {
        // Unsupported programs remain reviewable. Activation enforces the registry.
        unavailable.add(row.id);
      }
    }
  propagate();
  for (const row of after) {
    if (
      row.kind === "recipe" &&
      row.steps.some((step) => {
        const lost = step.alternatives.map(
          (a) =>
            (!!a.action &&
              !usableRecipeAction(programs.get(a.action), step.rarity)) ||
            [...a.inputs, ...(a.action ? [a.action] : [])].some((id) =>
              unavailable.has(id),
            ),
        );
        return row.recovery.onUnavailable === "stop"
          ? lost.some(Boolean)
          : lost.every(Boolean);
      })
    )
      unavailable.add(row.id);
  }
  propagate();
  const impact = [...affected.keys()]
    .filter(
      (id) =>
        !changed.has(id) ||
        index.get(id)?.kind === "build" ||
        previous.get(id)?.kind === "build",
    )
    .sort()
    .map((id) => {
      const parents = unresolved.has(id)
        ? unresolved
        : scopePaths.has(id)
          ? scopePaths
          : affected;
      const path = [id];
      for (let p = parents.get(id); p != null; p = parents.get(p)) path.push(p);
      const row = index.get(id);
      const owner = row?.kind === "build" ? index.get(row.archetype) : row;
      const substitutes = owner
        ? semanticGoals(owner).flatMap(([primary, ...others]) =>
            primary && !live.has(primary)
              ? others.filter((x) => live.has(x))
              : [],
          )
        : [];
      return {
        id,
        path: path.reverse(),
        blockers: blockers.get(id) ?? [],
        status: unresolved.has(id)
          ? "unresolved"
          : unavailable.has(id) ||
              ((row ?? previous.get(id))?.kind === "build" &&
                !builds.after.includes(id))
            ? "disabled"
            : "affected",
        substitutes: [...new Set(substitutes)],
      };
    });
  return { builds, impact };
}
export function impactedFacts(rows: Entity[], changed: Set<string>) {
  return impactReview(rows, rows, changed, new Set(), new Set()).map(
    (x) => x.id,
  );
}
function validateSourcedTier(
  row: Extract<Entity, { kind: "modifier" }>,
  rows: Entity[],
  index: Map<string, Entity>,
) {
  const { tier } = row;
  const linked = row.requires
    .map((id) => index.get(id))
    .filter((d) => d?.kind === "modifier" && d.definition);
  const parent = linked.length === 1 ? linked[0] : undefined;
  const definition =
    row.definition ??
    (parent?.kind === "modifier" && !parent.tier
      ? parent.definition
      : undefined);
  if (!tier) throw Error("Missing tier");
  if (
    rows.some(
      (other) =>
        other.id !== row.id &&
        other.kind === "modifier" &&
        other.tier?.group === tier.group &&
        other.tier.name === tier.name,
    )
  )
    throw Error("Duplicate sourced tier");
  if (
    !definition ||
    definition.name !== tier.name ||
    definition.level !== tier.level ||
    definition.group !== tier.group ||
    definition.side !== tier.side ||
    JSON.stringify([...definition.tags].sort()) !==
      JSON.stringify([...tier.tags].sort()) ||
    rows.some(
      (c) =>
        c.kind === "base" &&
        allowed(tier, new Set(c.tags)) &&
        !definition.classes.includes(c.category),
    ) ||
    !definition.classes.every((name) =>
      rows.some(
        (c) =>
          c.kind === "class" && c.name === name && row.requires.includes(c.id),
      ),
    )
  )
    throw Error("Inconsistent tier definition or class dependency");
  let i = 0;
  const lines = definition.pattern.replace(/#/g, () => {
    const [lo, hi] = definition.ranges[i++]!;
    return lo === hi ? String(lo) : "(" + lo + "-" + hi + ")";
  });
  if (
    lines !== tier.lines.join("|") ||
    JSON.stringify(definition.ranges) !== JSON.stringify(tier.bounds)
  )
    throw Error("Inconsistent tier bounds or lines");
}
export function resolveKnowledge(
  rows: Entity[],
  removed: ReadonlySet<string>,
  pool: Pool,
  revision: string,
  registry: OperationRegistry = operations,
  retiredGroups: readonly string[] = [],
  inventory: "legacy" | "catalogue-v1" = selection.format ?? "legacy",
  game = release,
) {
  if (inventory === "legacy") rows = withClasses(rows);
  const acquisition: Acquisition = {
    modifiers: new Map(),
    classes: new Map(),
    bases: new Map(),
  };
  const resources = new Map<string, CurrencyRef>();
  const classes = new Map<string, string>();
  const classTokens = new Set<string>();
  for (const c of rows)
    if (c.kind === "class") {
      const allowed = new Set<string>();
      for (const s of c.states ?? []) {
        validateContainers(s.containers ?? []);
        if (
          allowed.has(s.rarity) ||
          (s.rarity === "Normal"
            ? s.Prefix + s.Suffix !== 0 || !!s.containers?.length
            : s.Prefix + s.Suffix === 0 && !s.containers?.length) ||
          (["Normal", "Magic", "Rare"].includes(s.rarity) &&
            s.named !== (s.rarity === "Rare"))
        )
          throw Error("Invalid state");
        allowed.add(s.rarity);
      }
      for (const s of c.states ?? [])
        if (
          s.transitions.some(
            (t) => !allowed.has(t) && t !== "Magic" && t !== "Rare",
          )
        )
          throw Error("Invalid transition");
      for (const alias of new Set([c.id, c.name, c.label ?? c.name])) {
        if (classTokens.has(alias)) throw Error("Duplicate class " + alias);
        classTokens.add(alias);
        if (alias === c.id || alias === c.name) classes.set(alias, c.id);
      }
    }
  function classId(key: string) {
    const id = classes.get(key);
    if (!id) throw Error("Unknown class " + key);
    return id;
  }
  const byId = new Map(rows.map((r) => [r.id, r]));
  function canonical(key: string) {
    const c = byId.get(classId(key));
    if (c?.kind !== "class") throw Error("Invalid class");
    return c.name;
  }
  rows = rows.map((r): Entity => {
    switch (r.kind) {
      case "recipe":
        return r.category ? { ...r, category: canonical(r.category) } : r;
      case "base":
      case "strategy":
        return { ...r, category: canonical(r.category) };
      case "modifier":
        return r.definition
          ? {
              ...r,
              definition: {
                ...r.definition,
                classes: r.definition.classes.map(canonical),
              },
            }
          : r;
      case "action":
        return {
          ...r,
          conditions: {
            ...r.conditions,
            categories: r.conditions.categories.map(canonical),
          },
        };
      case "archetype":
        return {
          ...r,
          slots: r.slots.map((s) => ({
            ...s,
            category: canonical(s.category),
          })),
        };
      default:
        return r;
    }
  });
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
      for (const token of new Set([row.name, row.label ?? row.name])) {
        const key = baseKey(row.category, token);
        claim("base:" + key);
        acquisition.bases.set(key, {
          id: row.id,
          name: row.name,
          label: row.label ?? row.name,
        });
      }
    }
    if (row.kind === "action") claim("action:" + row.name);
    if (row.kind === "currency") {
      const ref = {
        id: row.id,
        name: row.name,
        label: row.label ?? row.name,
        ...(row.priority !== undefined ? { priority: row.priority } : {}),
      };
      for (const key of new Set(
        [ref.id, ref.name, ref.label].map((t) => t.toLowerCase()),
      ))
        claim("currency:" + key);
      for (const token of new Set([ref.id, ref.name, ref.label])) {
        resources.set(token, ref);
      }
    }
    if (row.kind === "modifier") {
      const { tier: t, definition: d } = row;
      if (!t && !d) throw Error("Empty modifier");
      const key = t?.name ?? d!.name;
      for (const token of [key, row.label ?? key]) {
        const prior = acquisition.modifiers.get(token);
        if (prior && prior !== key) throw Error("Ambiguous modifier label");
        acquisition.modifiers.set(token, key);
      }
      if (t?.provenance) {
        validateSourcedTier(row, rows, byId);
        const s = t.provenance.scope;
        if (
          s.build !== game.build ||
          s.version !== game.version ||
          s.league !== game.league ||
          s.patch !== game.patch
        )
          throw Error("Stale tier evidence " + t.id);
      }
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
    if (!row && removed.has(id)) return;
    if (!row || path.has(id)) throw Error("Missing or cyclic dependency " + id);
    path.add(id);
    if (!supported(row, game)) disabled.add(id);
    if (
      row.kind === "build" &&
      row.profile &&
      !removed.has(row.profile.unit) &&
      index.get(row.profile.unit)?.kind !== "currency"
    )
      throw Error("Unknown build budget currency");
    for (const tag of tags(row))
      if (index.get(tagId(tag))?.kind !== "tag")
        throw Error("Missing tag " + tag);
    for (const ref of requiredFacts(row, classId)) {
      visit(ref);
      if (index.has(ref) && isBuildFact(index.get(ref)!) && !isBuildFact(row))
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
      if (
        retired.has(row.id) &&
        row.costs.some((id) => !index.has(id) && removed.has(id))
      )
        continue;
      const follow = row.coverage?.follow;
      if (follow && !retired.has(row.id)) {
        const child = index.get(follow.action);
        if (
          !row.coverage?.ids.includes(follow.tier) ||
          child?.kind !== "action" ||
          !child.coverage ||
          child.coverage.follow
        )
          throw Error("Unsupported recovery chain");
      }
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
      for (const rarity of [program.from, program.to])
        if (
          !["Normal", "Magic", "Rare"].includes(rarity) &&
          !rows.some(
            (r) =>
              r.kind === "class" &&
              (!program.conditions.categories.length ||
                program.conditions.categories.includes(r.name)) &&
              r.states?.some((s) => s.rarity === rarity),
          )
        )
          throw Error("Unknown rarity");
      if (
        program.container &&
        !rows.some(
          (c) =>
            c.kind === "class" &&
            (!program.conditions.categories.length ||
              program.conditions.categories.includes(c.name)) &&
            c.states?.some(
              (s) =>
                s.rarity === program.to &&
                s.containers?.some((x) => x.id === program.container),
            ),
        )
      )
        throw Error("Unknown target container " + program.id);
      if (!retired.has(row.id)) actions.push(program);
    }
  const book: typeof catalogue = { bases: [], mods: [] };
  const active: Pool = {
    ...pool,
    revision,
    patch: game.patch,
    bases: [],
    mods: [],
  };
  const currencies = new Map<string, string>(),
    blocked = new Set<string>(),
    blockedBases = new Set<string>();
  for (const row of rows) {
    if (retired.has(row.id)) {
      if (row.kind === "currency") {
        blocked.add(row.name);
        if (row.label) blocked.add(row.label);
      }
      if (row.kind === "base") blockedBases.add(row.category + ":" + row.name);
      continue;
    }
    if (row.kind === "class")
      for (const token of [row.name, row.label ?? row.name])
        acquisition.classes.set(token, {
          id: row.id,
          name: row.name,
          rareSlots: row.rareSlots,
          techniques: row.techniques ?? [],
          ...(row.states ? { states: row.states } : {}),
        });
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
      if (row.tier)
        active.mods.push(
          row.label ? { ...row.tier, label: row.label } : row.tier,
        );
    }
  }
  for (const a of actions)
    if (a.sequence) {
      const follow = actions.find((x) => x.id === a.sequence!.follow);
      if (
        !follow ||
        follow.sequence ||
        follow.change ||
        follow.rescan ||
        follow.from !== a.to ||
        follow.to !== a.to
      )
        throw Error("Unsupported follow-up roll");
    }
  const knownActions = new Set(
    rows.filter((r) => r.kind === "action").map((r) => r.id),
  );
  const knownInputs = new Set(
    rows.filter((r) => r.kind === "currency").map((r) => r.id),
  );
  for (const id of removed) {
    knownInputs.add(id);
    knownActions.add(id);
  }
  const programs = new Map(actions.map((a) => [a.id, a]));
  const strategies = rows.filter((r) => r.kind === "strategy");

  const groups = new Set([...retiredGroups, ...rows.flatMap(modifierGroups)]);
  const liveGroups = new Set(
    [...active.mods, ...book.mods].map((m) => m.group),
  );
  for (const row of rows)
    if (row.kind === "class" && !retired.has(row.id))
      for (const state of row.states ?? [])
        for (const rule of state.containers ?? [])
          if (rule.groups.some((group) => !groups.has(group)))
            throw Error("Unknown container group");
  for (const a of actions)
    if (a.protectedGroups?.some((g) => !groups.has(g)))
      throw Error("Unknown protected group");
  for (const a of actions)
    if (a.force && !groups.has(a.force)) throw Error("Unknown forced modifier");
  for (const s of strategies) checkStrategy(s, groups, knownActions);
  const ranked = strategies
    .map((s) => ({
      ...s,
      rules: s.rules.filter((r) => !r.action || !retired.has(r.action)),
    }))
    .filter(
      (s) =>
        !retired.has(s.id) &&
        goalsAvailable(
          s.goals.map((g) => g.groups),
          liveGroups,
        ),
    )
    .sort(
      (a, b) =>
        (a.priority ?? 0) - (b.priority ?? 0) || a.id.localeCompare(b.id),
    );
  const strategy = ranked[0] ?? null;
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
    acquisition,
    resources,
    builds: resolveBuilds(index, disabled, groups, liveGroups),
    strategies: ranked,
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

export function identity(row: Entity) {
  switch (row.kind) {
    case "interaction":
    case "archetype":
    case "build":
    case "strategy":
    case "recipe":
    case "action":
      return [row.kind, row.id];
    case "modifier":
      return [
        row.kind,
        row.tier?.id,
        row.tier?.group,
        row.tier?.side,
        row.tier?.name,
        row.definition?.side,
        row.definition?.group,
        row.definition?.name,
      ];
    case "class":
      return [row.kind, row.name, row.grammar, row.rareSlots];
    case "base":
      return [row.kind, row.category, row.name];
    default:
      return [row.kind, row.name];
  }
}
