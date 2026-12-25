import { createHash } from "node:crypto";
import {
  allowed,
  fits,
  resolvePool,
  zeroWeight,
  type Pool,
  type Tier,
} from "./pools";
import { isActivated, reviewedSource } from "./poolTrust";
import type { Equipment } from "./crafting";
import type { ScopeIdentity } from "./gameContext";

// Explicit advanced headers from the reviewed Blood Span and Gazelle's sandals examples.
// Never infer a displayed rank from the source identifier or the number of eligible tiers.
export const ranks = new Map([
  ["Cheetah's", 2],
  ["Gazelle's", 3],
  ["of the Walrus", 4],
]);

export type Observation = {
  source: "game";
  scan: string;
  at: number;
  scope: ScopeIdentity;
  category: string;
  base: string;
  definition: string;
  side: string;
  name: string;
  tier: number;
  tags: string[];
  lines: string[];
  bounds: [number, number][];
};
export type Reconciliation = {
  status: "Confirmed" | "Conflicting";
  observations: Observation[];
};
export type ObservedFact = Observation & {
  status: Reconciliation["status"];
  reference: string;
};
export function factsFor(
  book: Pool,
  id: string,
  reference: string,
): ObservedFact[] {
  return book.mods.flatMap((t) => {
    const local = t.local;
    if (!local) return [];
    const observation = local.observations.find((o) => o.scan === id);
    return observation
      ? [{ ...observation, status: local.status, reference }]
      : [];
  });
}
export type Sample = { item: Equipment; id: string; at: number };
export function variant(item: Equipment) {
  return JSON.stringify([item.category, item.base]);
}
function ordinary(item: Equipment) {
  return (
    !!item.base &&
    ["Rare", "Magic"].includes(item.rarity) &&
    !item.restrictions.length &&
    !/quality|catalyst|sanctified|corrupted|fractured|desecrated|mirrored|augmented modifier/i.test(
      item.itemText,
    ) &&
    item.mods.every((m) =>
      ["Implicit", "Prefix", "Suffix"].includes(m.type ?? ""),
    )
  );
}
const range =
  /([+-]?\d+(?:\.\d+)?)\(([+-]?\d+(?:\.\d+)?)[–—-]([+-]?\d+(?:\.\d+)?)\)/g;
const bounds = /\([+-]?\d+(?:\.\d+)?[–—-][+-]?\d+(?:\.\d+)?\)/g;
function observe(
  book: Pool,
  scope: ScopeIdentity,
  sample: Sample,
): Observation[] {
  const { item, id, at } = sample;
  if (!ordinary(item) || !item.base) return [];
  const bases = book.bases.filter(
    (b) => b.category === item.category && b.name === item.base,
  );
  if (bases.length !== 1) return [];
  const tags = new Set(bases[0]!.tags);
  const observations: Observation[] = [];
  const groups = new Set<string>();
  for (const instance of new Set(
    item.mods.filter((m) => m.type !== "Implicit").map((m) => m.instance),
  )) {
    const mods = item.mods.filter((m) => m.instance === instance),
      first = mods[0]!;
    const header = first.evidence?.match(
      /^\{ (Prefix|Suffix) Modifier "([^"]+)" \(Tier: ([1-9]\d?)\)(?: — ([^{}]+))? \}$/,
    );
    if (
      !header ||
      !first.tier ||
      first.tier !== Number(header[3]) ||
      header[1] !== first.type ||
      mods.some((m) => m.evidence !== first.evidence)
    )
      return [];
    const lines = mods.map((m) =>
      m.text.replace(
        range,
        (_match, value: string, a: string, b: string) =>
          (value.startsWith("+") ? "+" : "") + "(" + a + "-" + b + ")",
      ),
    );
    const shape = (s: string) => s.replace(bounds, "#");
    const eligible = book.mods.filter(
      (t) =>
        t.name === header[2] &&
        t.side === first.type &&
        allowed(t, tags) &&
        t.lines.length === lines.length &&
        t.lines.every((l, i) => shape(l) === shape(lines[i]!)),
    );
    if (eligible.length !== 1) return [];
    const t = eligible[0]!;
    if (
      t.level > item.level ||
      zeroWeight(t) ||
      groups.has(t.group) ||
      t.adds.length
    )
      return [];
    groups.add(t.group);
    const observedTags =
      header[4]
        ?.split(", ")
        .map((tag) => tag.toLowerCase().replaceAll(" ", "_"))
        .sort() ?? [];
    if (observedTags.some((tag) => !t.tags.includes(tag))) return [];
    const values = mods.flatMap((m) => [...m.text.matchAll(range)]);
    if (
      !values.length &&
      t.bounds.every(([a, b]) => a === b) &&
      fits(t, mods)
    ) {
      observations.push({
        source: "game",
        scan: id,
        at,
        scope,
        category: item.category,
        base: item.base,
        definition: t.id,
        name: t.name,
        side: t.side,
        tier: first.tier,
        tags: observedTags,
        lines: t.lines,
        bounds: t.bounds,
      });
      continue;
    }
    if (
      !values.length ||
      values.length !== t.bounds.length ||
      values.some(
        (m) =>
          !Number.isFinite(Number(m[2])) ||
          !Number.isFinite(Number(m[3])) ||
          Number(m[2]) > Number(m[1]) ||
          Number(m[1]) > Number(m[3]),
      )
    ) {
      if (!fits(t, mods)) return [];
      continue;
    }
    const pairs = values.map(
      (m) => [Number(m[2]), Number(m[3])] as [number, number],
    );
    if (!fits({ ...t, bounds: pairs, lines }, mods)) return [];
    observations.push({
      source: "game",
      scan: id,
      at,
      scope,
      category: item.category,
      base: item.base,
      definition: t.id,
      name: t.name,
      side: t.side,
      tier: first.tier,
      tags: observedTags,
      lines,
      bounds: pairs,
    });
  }
  if (!observations.length) return [];
  const replacements = new Map(observations.map((o) => [o.definition, o]));
  const mods = book.mods.map((t) => {
    const o = replacements.get(t.id);
    return o ? { ...t, lines: o.lines, bounds: o.bounds } : t;
  });
  // Validate the entire item against the proposed ranges before accepting any fact.
  return resolvePool([{ ...book, mods }], item, {
    league: scope.league,
    patch: book.patch,
  }).input
    ? observations
    : [];
}

const derived = new WeakMap<
  Pool,
  { book: Pool; scope: ScopeIdentity; key: string }
>();
export function isReconciled(pool: Pool) {
  return derived.has(pool);
}
export function reconcileModifiers(
  book: Pool,
  scope: ScopeIdentity,
  samples: Sample[],
) {
  if (!samples.length || (!isActivated(book) && !reviewedSource(book)))
    return book;
  const key = variant(samples[0]!.item);
  if (samples.some((s) => variant(s.item) !== key)) return book;
  const claims = new Map<string, Observation[]>();
  for (const sample of samples) {
    for (const o of observe(book, scope, sample)) {
      const list = claims.get(o.definition) ?? [];
      if (!list.some((p) => p.scan === o.scan)) list.push(o);
      claims.set(o.definition, list);
    }
  }
  if (!claims.size) return book;
  const changes: unknown[] = [];
  const mods = book.mods.map((t): Tier => {
    const observations = claims.get(t.id);
    if (!observations) return t;
    const first = observations[0]!;
    const signature = (o: Observation) =>
      JSON.stringify([o.tier, o.lines, o.tags]);
    const conflict = observations.some(
      (o) => signature(o) !== signature(first),
    );
    const local: Reconciliation = {
      status: conflict ? "Conflicting" : "Confirmed",
      observations,
    };
    if (
      conflict ||
      (first.category === "Boots" &&
        ranks.has(t.name) &&
        ranks.get(t.name) !== first.tier) ||
      JSON.stringify(t.bounds) !== JSON.stringify(first.bounds)
    )
      changes.push([t.id, conflict ? "conflict" : signature(first)]);
    return conflict
      ? { ...t, local }
      : { ...t, local, lines: first.lines, bounds: first.bounds };
  });
  const revision = changes.length
    ? book.revision +
      "@" +
      createHash("sha256")
        .update(JSON.stringify([scope, variant(samples[0]!.item), changes]))
        .digest("hex")
    : book.revision;
  const result = { ...book, mods, revision };
  derived.set(result, { scope, book, key });
  return result;
}
export function effectivePool(
  book: Pool,
  item: Equipment | undefined,
  scope: ScopeIdentity,
  overlays?: ReadonlyMap<string, Pool>,
) {
  if (!item || !ordinary(item)) return book;
  const key = variant(item),
    candidate = overlays?.get(key);
  const source = candidate && derived.get(candidate);
  return candidate &&
    source?.book === book &&
    source.key === key &&
    source.scope.patch === scope.patch &&
    source.scope.league === scope.league
    ? candidate
    : book;
}
