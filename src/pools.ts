import { container, layout } from "./identities";
import { capacity } from "./identities";
import { release } from "./gameContext";
import { catalogue, type Side } from "./definitions";
import type { Equipment } from "./crafting";

type Weight =
  | { kind: "unknown" }
  | { kind: "confirmed"; value: number }
  | {
      kind: "estimated";
      value: number;
      samples: number;
      method: string;
      interval: [number, number];
    };
export function weight(w: Weight) {
  switch (w.kind) {
    case "unknown":
      return "Unknown";
    case "confirmed":
      return "Confirmed · " + w.value;
    case "estimated":
      return (
        "Estimated · " +
        w.value +
        " (" +
        w.interval.join("–") +
        ", n=" +
        w.samples +
        ", " +
        w.method +
        ")"
      );
  }
}
export type Tier = {
  local?: import("./reconciliation").Reconciliation;
  label?: string;
  id: string;
  side: Side;
  name: string;
  level: number;
  group: string;
  tags: string[];
  adds: string[];
  rules: [string, boolean][];
  lines: string[];
  bounds: [number, number][];
  weight: Weight;
  provenance?:
    | {
        source: string;
        revision: number;
        permission: "private-local";
        checked: string;
        scope: import("./release").Release;
      }
    | undefined;
};
export function zeroWeight(t: Tier) {
  return t.weight.kind === "confirmed" && t.weight.value === 0;
}
export type Pool = {
  activated?: true;
  patch: string;
  league: string | null;
  revision: string;
  source: string;
  reuse: string;
  checked: string;
  bases: { name: string; category: string; tags: string[] }[];
  mods: Tier[];
};
export const reference: Pool = {
  patch: release.patch,
  league: null,
  revision: "boots-2",
  source: "Path of Building 732031fad4a21147c6f15c3d18cb553a32c1d537",
  reuse: "Curated factual summary",
  checked: "2026-12-17",
  bases: catalogue.bases
    .filter((b) => b.category === "Boots")
    .map((b) => ({ ...b, tags: ["boots"] })),
  mods: catalogue.mods
    .filter(
      (m) =>
        [
          "MovementVelocity",
          "ColdResistance",
          "FireResistance",
          "LightningResistance",
          "LifeRegeneration",
          "IncreasedLife",
        ].includes(m.group) && m.classes.includes("Boots"),
    )
    .map((m, index, list) => ({
      id:
        m.name === "of Convalescence"
          ? "LifeRegeneration7"
          : m.group.replace(/Resistance$/, "Resist") +
            (1 +
              list.slice(0, index).filter((x) => x.group === m.group).length),
      side: m.side,
      name: m.name,
      group: m.group,
      level: m.level,
      tags: m.tags,
      adds: [],
      rules: [["boots", true]],
      lines: [
        m.pattern.replace(
          "#",
          m.ranges[0]![0] === m.ranges[0]![1]
            ? String(m.ranges[0]![0])
            : "(" + m.ranges[0]!.join("-") + ")",
        ),
      ],
      bounds: m.ranges,
      weight: { kind: "unknown" },
    })),
};
type Scope = { patch: string; league: string };
export function selectPool(books: Pool[], scope: Scope) {
  if (!scope.patch || !scope.league) return;
  const same = books.filter(
    (b) =>
      b.patch === scope.patch &&
      b.mods.every(
        (t) =>
          !t.provenance ||
          (t.provenance.scope.patch === scope.patch &&
            t.provenance.scope.league === scope.league),
      ),
  );
  const specific = same.filter((b) => b.league === scope.league);
  const found = specific.length
    ? specific
    : same.filter((b) => b.league === null);
  return found.length === 1 ? found[0] : undefined;
}
export function allowed(m: Tier, tags: Set<string>) {
  return m.rules.find(([key]) => tags.has(key))?.[1] === true;
}
export function fits(t: Tier, lines: Equipment["mods"]) {
  if (t.lines.length !== lines.length) return false;
  const range = /\((-?\d+(?:\.\d+)?)[–-](-?\d+(?:\.\d+)?)\)/g;
  const shape = (s: string) => s.replace(/\d+(?:\.\d+)?/g, "#");
  for (const [i, l] of lines.entries()) {
    const actual = l.text.replace(range, "");
    const template = t.lines[i]!;
    if (
      shape(actual) !== shape(template.replace(range, "#")) &&
      shape(actual) !==
        shape(
          template.replace(range, (_, start: string) =>
            start.startsWith("-") ? "-#" : "#",
          ),
        )
    )
      return false;
    const copied = [...l.text.matchAll(range)].map((m) => [
      Number(m[1]),
      Number(m[2]),
    ]);
    const expected = [...template.matchAll(range)].map((m) => [
      Number(m[1]),
      Number(m[2]),
    ]);
    if (copied.length && JSON.stringify(copied) !== JSON.stringify(expected))
      return false;
  }
  const numbers = lines.flatMap((l) => l.values);
  return (
    t.bounds.length === numbers.length &&
    t.bounds.every(
      ([a, b], i) =>
        numbers[i]! >= Math.min(a, b) && numbers[i]! <= Math.max(a, b),
    )
  );
}
type RollInput = Scope & {
  quality?: number;
  rareSlots?: number;
  states?: import("./identities").ItemState[];
  base: string;
  category: string;
  level: number;
  rarity: string;
  occupied: { Prefix: number; Suffix: number };
  tiers: Tier[];
  installed: Tier[];
  baseTags: string[];
  removalExtras: Tier[];
  grades?: { tier: number | null; marked: boolean }[];
  original: string[];
  rolled: number[][];
  tagExcluded: number;
  denied: { group: string; names: string[]; reason: string }[];
  tags: string[];
  restriction: string;
  model?: import("./actionPools").RollModel;
};
export function resolvePool(
  books: Pool[],
  item: Equipment,
  scope: Scope,
  conflict = false,
  model?: RollInput["model"],
) {
  const empty = (reason: string) => ({
    reason,
    input: null as RollInput | null,
    rows: [] as Tier[],
    blocked: [] as string[],
    revision: "",
    context: "",
    source: "",
    reuse: "",
    checked: "",
  });
  if (
    (item.patch && scope.patch && item.patch !== scope.patch) ||
    (item.league && scope.league && item.league !== scope.league)
  )
    return empty("Item and market scope disagree.");
  const patch = item.patch || scope.patch,
    league = item.league || scope.league;
  const book = selectPool(books, { patch, league });
  if (!book)
    return empty(
      !patch || !league
        ? "Set patch and league in Market settings and rescan."
        : "No matching patch and league revision.",
    );
  const matches = book.bases.filter(
    (b) => b.name === item.base && b.category === item.category,
  );
  if (
    new Set(matches.map((b) => JSON.stringify([...b.tags].sort()))).size !== 1
  )
    return empty("Unknown or ambiguous base.");
  const tags = new Set(matches[0]!.tags);
  const details = {
    revision: book.revision,
    context:
      patch + " · " + league + (book.league === null ? " · General rules" : ""),
    source: book.source,
    reuse: book.reuse,
    checked: book.checked,
  };
  const stop = (reason: string) => ({ ...empty(reason), ...details });
  if (
    item.restrictions.some((x) =>
      [
        "Unidentified",
        "Mirrored",
        "Unmodifiable",
        "Sanctified",
        "Fractured Item",
      ].includes(x),
    )
  )
    return stop("Modification restricted or item unidentified.");
  if (conflict) return stop("Conflicting modifier evidence.");
  const occupied = new Set<string>();
  const max = capacity(item, item.rarity === "Normal" ? "Rare" : item.rarity);
  const left = { ...max };
  const groups = new Map<number, Equipment["mods"]>();
  for (const mod of item.mods) {
    if (["Implicit", "Enchant", "Rune"].includes(mod.type ?? "")) continue;
    const lines = groups.get(mod.instance) ?? [];
    lines.push(mod);
    groups.set(mod.instance, lines);
  }
  if (item.rarity !== "Normal" && !groups.size)
    return stop("Explicit modifiers missing.");
  if (item.rarity === "Normal" && groups.size)
    return stop("Unexpected explicit modifiers on Normal equipment.");
  const installed: Tier[] = [];
  for (const lines of groups.values()) {
    const first = lines[0]!;
    const name = first.evidence?.match(/"([^"]+)"/)?.[1];
    if (!name)
      return stop("Need advanced modifier names to verify occupied groups.");
    const found = book.mods.filter(
      (m) => m.name === name && m.side === first.type && fits(m, lines),
    );
    if (found.length > 1) {
      const eligible = found.filter((m) =>
        allowed(m, new Set(matches[0]!.tags)),
      );
      if (eligible.length === 1) found.splice(0, found.length, eligible[0]!);
    }
    if (found.length !== 1)
      return stop("Unknown or ambiguous modifier · " + name);
    const mod = found[0]!;
    if (
      occupied.has(mod.group) ||
      (!container(item, item.rarity, mod.group) && --left[mod.side] < 0) ||
      mod.level > item.level
    )
      return stop("Conflicting evidence · " + name);
    installed.push(mod);
    occupied.add(mod.group);
    for (const tag of mod.adds) tags.add(tag);
  }
  if (!layout(item, item.rarity, occupied))
    return stop("Conflicting container evidence.");
  for (const mod of installed) {
    const others = new Set(matches[0]!.tags);
    for (const other of installed)
      if (other !== mod) for (const tag of other.adds) others.add(tag);
    if (!allowed(mod, others))
      return stop("Conflicting modifier tags · " + mod.name);
  }
  const tiers = book.mods.filter((m) => allowed(m, tags));
  const denied = new Map<string, RollInput["denied"][number]>();
  for (const m of book.mods) {
    const rule = m.rules.find(([key]) => tags.has(key));
    if (rule?.[1]) continue;
    const reason = rule
      ? "Blocked by " + rule[0] + " spawn tag"
      : "No matching spawn tag";
    const key = m.group + "|" + reason;
    const row = denied.get(key) ?? {
      group: m.group,
      names: [] as string[],
      reason,
    };
    row.names.push(m.name);
    denied.set(key, row);
  }
  const rows = tiers
    .filter(
      (m) =>
        m.level <= item.level &&
        (container(item, item.rarity, m.group) || left[m.side] > 0) &&
        layout(item, item.rarity, [...occupied, m.group]) &&
        !occupied.has(m.group) &&
        !zeroWeight(m),
    )
    .sort(
      (a, b) =>
        a.side.localeCompare(b.side) ||
        a.group.localeCompare(b.group) ||
        b.level - a.level,
    );
  return {
    ...details,
    input: {
      quality: Number(
        item.properties
          .find((p) => /^Quality/i.test(p))
          ?.match(/(\d+)%/)?.[1] ?? 0,
      ),
      base: matches[0]!.name,
      category: item.category,
      ...(item.states ? { states: item.states } : {}),
      ...(item.rareSlots ? { rareSlots: item.rareSlots } : {}),
      level: item.level,
      rarity: item.rarity,
      patch,
      league,
      occupied: {
        Prefix: max.Prefix - left.Prefix,
        Suffix: max.Suffix - left.Suffix,
      },
      tiers,
      installed,
      baseTags: matches[0]!.tags,
      // Removing an affix can reveal a later allow rule hidden by its added tag.
      removalExtras: installed.some((t) => t.adds.length)
        ? book.mods.filter(
            (m) =>
              !allowed(m, tags) &&
              m.rules.some(([key, yes]) => yes && tags.has(key)),
          )
        : [],
      rolled: [...groups.values()].map((lines) =>
        lines.flatMap((l) => l.values),
      ),
      grades: [...groups.values()].map(([m]) => ({
        tier: m?.tier ?? null,
        marked: !!m?.evidence?.startsWith("{ Desecrated "),
      })),
      original: [...groups.values()].map((lines) =>
        lines.map((l) => l.text).join(" / "),
      ),
      tagExcluded: book.mods.length - tiers.length,
      denied: [...denied.values()],
      ...(model ? { model } : {}),
      tags: [...tags],
      restriction: item.restrictions.join(", "),
    } satisfies RollInput,
    rows,
    blocked: [...occupied],
    reason:
      item.rarity === "Normal"
        ? "Base tiers before action rules."
        : !left.Prefix && !left.Suffix
          ? "No open affix slots."
          : "Open slots only. Action restrictions may narrow the list.",
  };
}
export type PoolView = ReturnType<typeof resolvePool>;
