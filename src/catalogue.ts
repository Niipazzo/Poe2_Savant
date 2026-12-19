import { slots } from "./identities";
import type { catalogue, Definition } from "./definitions";
import type { parseItem } from "./parser";
type Item = Extract<ReturnType<typeof parseItem>, { status: "Item" }>;
type Mod = Item["mods"][number];
const range = /\((\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)\)/g;
function signature(line: string) {
  return line.replace(range, "").replace(/\d+(?:\.\d+)?/g, "#");
}
function format([min, max]: [number, number]) {
  return min === max ? String(min) : min + "–" + max;
}
function match(lines: Mod[], definitions: Definition[]) {
  const first = lines[0]!;
  const name = first.evidence?.match(/"([^"]+)"/)?.[1];
  const pattern = lines.map((m) => signature(m.text)).join("|");
  const values = lines.flatMap((m) => m.values);
  const matches = definitions.filter(
    (d) =>
      d.pattern === pattern &&
      (!name || name === d.name) &&
      (!first.type || first.type === d.side) &&
      (name ||
        d.ranges.every(([lo, hi], i) => values[i]! >= lo && values[i]! <= hi)),
  );
  return matches.length === 1 ? matches[0] : undefined;
}
export function analyse(item: Item, book: typeof catalogue) {
  const base = book.bases.find(
    (b) => b.category === item.category && b.name === item.base,
  );
  const definitions = book.mods.filter(
    (m) =>
      base &&
      m.classes.includes(base.category) &&
      (!m.requiresArmour ||
        base.category !== "Boots" ||
        base.defence.includes("Armour")),
  );
  const instances = new Map<number, Mod[]>();
  for (const m of item.mods) {
    const lines = instances.get(m.instance) ?? [];
    lines.push(m);
    instances.set(m.instance, lines);
  }
  const max =
    item.rarity === "Rare" ? slots(item) : item.rarity === "Magic" ? 1 : 0;
  const remaining = { Prefix: max, Suffix: max };
  let certain = !!base && !item.restrictions.includes("Unidentified");
  let complete = true;
  const occupied = new Set<string>();
  const details = new Map<
    number,
    { definition: Definition | undefined; conflict: boolean }
  >();
  for (const [id, lines] of instances) {
    const first = lines[0]!;
    if (["Implicit", "Enchant", "Rune"].includes(first.type ?? "")) continue;
    const definition = match(lines, definitions);
    const side = first.type ?? definition?.side;
    if (side === "Prefix" || side === "Suffix") {
      if (--remaining[side] < 0) certain = false;
    } else certain = false;
    if (!definition) {
      complete = false;
      continue;
    }
    const values = lines.flatMap((m) => m.values);
    const copied = lines.flatMap((m) =>
      Array.from(m.text.matchAll(range), (r) => r[1] + "–" + r[2]),
    );
    const bounds = definition.ranges.filter(([a, b]) => a !== b).map(format);
    const duplicate = occupied.has(definition.group);
    if (duplicate) certain = false;
    const conflict =
      duplicate ||
      item.level < definition.level ||
      definition.ranges.some(
        ([min, max], i) =>
          values[i] === undefined || values[i] < min || values[i] > max,
      ) ||
      (copied.length > 0 && copied.join() !== bounds.join());
    if (conflict) complete = false;
    occupied.add(definition.group);
    details.set(id, { definition, conflict });
  }
  if (max > 0 && remaining.Prefix === max && remaining.Suffix === max)
    certain = false;
  const open = certain ? remaining : null;
  const locked = item.restrictions.some((r) =>
    ["Mirrored", "Unmodifiable", "Sanctified"].includes(r),
  );
  const pool = locked
    ? []
    : open && complete
      ? definitions.filter(
          (d) =>
            item.level >= d.level && open[d.side] > 0 && !occupied.has(d.group),
        )
      : null;
  const lines = item.mods.map((m) => {
    const detail = details.get(m.instance);
    const d = detail?.definition;
    return {
      group: d?.group ?? null,
      tags: d?.tags ?? null,
      side: d?.side ?? null,
      level: d?.level ?? null,
      ranges: d?.ranges.map(format) ?? null,
      copied: Array.from(m.text.matchAll(range), (r) => r[1] + "–" + r[2]),
      conflict: detail?.conflict ?? false,
    };
  });
  return {
    base: base ? (item.baseLabel ?? base.name) : null,
    defence: base?.defence ?? null,
    lines,
    open,
    eligible: pool?.map((d) => d.name) ?? null,
    candidates: (pool ?? []).map((d) => ({
      name: d.name,
      group: d.group,
      side: d.side,
      ranges: d.ranges.map(format),
    })),
    blocked: [...occupied],
    locked,
  };
}
export type Summary = ReturnType<typeof analyse>;
