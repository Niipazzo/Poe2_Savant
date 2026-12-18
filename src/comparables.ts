import { reviewState, type Evidence } from "./capture";
import type { Equipment } from "./crafting";
const canon = (s: string) =>
  s
    .toLowerCase()
    .replace(/\([\d.-]+\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
const numbers = (s: string) =>
  [...s.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
const shape = (s: string) => s.replace(/\d+(?:\.\d+)?/g, "#");
function similar(a: string, b: string) {
  if (shape(a) !== shape(b)) return false;
  const n = numbers(b);
  return numbers(a).every((x, i) => Math.abs(x - n[i]!) <= Math.abs(x) * 0.1);
}
export type Band = {
  low: number;
  high: number;
  median: number;
  count: number;
  oldest: number;
  wide: boolean;
};
export type Comparison = { current: Band | null; added: Record<string, Band> };
export function compareAsks(
  item: Equipment,
  scope: { league: string; patch: string },
  rows: Evidence[],
  now: number,
  rates: Record<string, number | null>,
): Comparison {
  const out: Comparison = { current: null, added: {} };
  if (
    !scope.patch ||
    !scope.league ||
    !item.base ||
    item.restrictions.length ||
    !item.mods.length ||
    item.mods.some((m) => !m.type) ||
    !["Magic", "Rare"].includes(item.rarity)
  )
    return out;
  const quality = item.properties
    .find((x) => x.startsWith("Quality"))
    ?.match(/\d+%/)?.[0];
  const buckets = new Map<string, Map<string, { price: number; at: number }>>();
  for (const row of rows) {
    const ctx = row.context;
    if (
      ctx.patch !== scope.patch ||
      ctx.league !== scope.league ||
      !Number.isFinite(ctx.at) ||
      ctx.at > now ||
      now - ctx.at >= 86400000 ||
      row.ambiguous ||
      row.corrupted ||
      reviewState(row).pending ||
      canon(row.base) !== canon(item.base) ||
      Math.abs(item.level - row.level) > 5 ||
      quality !== row.quality?.match(/\d+%/)?.[0] ||
      row.mods.length < item.mods.length ||
      row.mods.length > item.mods.length + 1
    )
      continue;
    const rate =
      row.unit === "Exalted"
        ? 1
        : rates[
            (
              {
                Alchemy: "Orb of Alchemy",
                Annulment: "Orb of Annulment",
                Mirror: "Mirror of Kalandra",
              } as Record<string, string>
            )[row.unit] ?? row.unit + " Orb"
          ];
    if (
      !rate ||
      rate <= 0 ||
      !Number.isFinite(rate * row.amount) ||
      row.amount <= 0
    )
      continue;
    const rest = row.mods.map((m, i) => ({
      line: canon(m),
      side: row.tiers[i]?.[0]?.toUpperCase(),
    }));
    if (
      !item.mods.every((m) => {
        const idx = rest.findIndex(
          (r) =>
            similar(canon(m.text), r.line) &&
            (!r.side || r.side === m.type?.[0]),
        );
        if (idx < 0) return false;
        rest.splice(idx, 1);
        return true;
      })
    )
      continue;
    const extra = rest[0];
    if (extra && !["P", "S"].includes(extra.side ?? "")) continue;
    const key = extra ? shape(extra.line) : "";
    const bucket =
      buckets.get(key) ?? new Map<string, { price: number; at: number }>();
    const fingerprint = JSON.stringify([
      canon(row.name),
      row.level,
      row.mods.map(canon).sort(),
    ]);
    if (!bucket.has(fingerprint) || bucket.get(fingerprint)!.at < ctx.at)
      bucket.set(fingerprint, { price: rate * row.amount, at: ctx.at });
    buckets.set(key, bucket);
  }
  for (const [key, bucket] of buckets) {
    const values = [...bucket.values()].sort((a, b) => a.price - b.price),
      count = values.length;
    if (count < 3) continue;
    const low = values[0]!.price,
      high = values[count - 1]!.price;
    const band = {
      low,
      high,
      count,
      median:
        (values[Math.floor(count / 2)]!.price +
          values[Math.floor((count - 1) / 2)]!.price) /
        2,
      oldest: Math.min(...values.map((v) => v.at)),
      wide: high > low * 2,
    };
    if (key) out.added[key] = band;
    else out.current = band;
  }
  return out;
}
