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
function similar(a: string, b: string, tolerance: number) {
  if (shape(a) !== shape(b)) return false;
  const n = numbers(b);
  return numbers(a).every(
    (x, i) => Math.abs(x - n[i]!) <= Math.abs(x) * tolerance,
  );
}
export type Band = {
  low: number;
  high: number;
  median: number;
  count: number;
  oldest: number;
  wide: boolean;
  examples: Sample[];
};
type Sample = {
  price: number;
  at: number;
  amount: number;
  unit: string;
  distance: number;
  matched: number | null;
  shown: number | null;
};
const day = 86400000;
function frozenRate(row: Evidence) {
  if (row.unit === "Exalted") return 1;
  const name =
    (
      {
        Alchemy: "Orb of Alchemy",
        Annulment: "Orb of Annulment",
        Mirror: "Mirror of Kalandra",
      } as Record<string, string>
    )[row.unit] ?? row.unit + " Orb";
  const lookup = (key: string) =>
    row.context.rates?.find(
      (r) =>
        r.name === key &&
        !/stale/i.test(r.source) &&
        r.at <= row.context.at &&
        row.context.at - r.at < day &&
        r.price > 0,
    );
  const rate = lookup(name);
  if (rate?.currency === "Ex") return rate.price;
  const div = lookup("Divine Orb");
  if (rate?.currency === "Div" && div?.currency === "Ex")
    return rate.price * div.price;
  return undefined;
}
export type Comparison = {
  nearby: Band | null;
  previous: Band | null;
  validation: { count: number; within: number } | null;
  current: Band | null;
  added: Record<string, Band>;
};
export function compareAsks(
  item: Equipment,
  scope: { league: string; patch: string },
  rows: Evidence[],
  now: number,
): Comparison {
  const out: Comparison = {
    current: null,
    added: {},
    nearby: null,
    previous: null,
    validation: null,
  };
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
  const buckets = new Map<string, Map<string, Sample>>();
  for (const row of rows) {
    const ctx = row.context;
    const historical = now - ctx.at >= day;
    if (
      (historical &&
        row.reviewed &&
        (!row.reviewedAt || row.reviewedAt > now - day)) ||
      (row.reviewedAt ?? 0) > now ||
      ctx.patch !== scope.patch ||
      ctx.league !== scope.league ||
      !Number.isFinite(ctx.at) ||
      ctx.at > now ||
      now - ctx.at >= 2 * day ||
      row.ambiguous ||
      row.corrupted ||
      reviewState(row).pending ||
      canon(row.base) !== canon(item.base) ||
      Math.abs(item.level - row.level) > 5 ||
      quality !== row.quality?.match(/\d+%/)?.[0] ||
      row.mods.length < item.mods.length ||
      row.mods.length > item.mods.length + 2
    )
      continue;
    const rate = frozenRate(row);
    if (
      !rate ||
      rate <= 0 ||
      !Number.isFinite(rate * row.amount) ||
      row.amount <= 0
    )
      continue;
    const rest = row.mods.map((m, i) => ({
      line: canon(m),
      tier: Number(row.tiers[i]?.slice(1)),
      side: row.tiers[i]?.[0]?.toUpperCase(),
    }));
    let distance = Math.abs(item.level - row.level) / 100,
      near = false;
    for (const m of item.mods) {
      const line = canon(m.text);
      const candidates = rest
        .filter(
          (r) =>
            similar(line, r.line, 0.2) &&
            (m.type === "Implicit" ? !r.side : r.side === m.type?.[0]),
        )
        .map((r) => {
          const tier = m.tier && r.tier ? Math.abs(m.tier - r.tier) : 0;
          const n = numbers(r.line);
          const delta = Math.max(
            0,
            ...numbers(line).map(
              (v, i) => Math.abs(v - n[i]!) / Math.max(1, v),
            ),
          );
          return { r, tier, delta, score: delta + tier * 0.1 };
        })
        .sort((a, b) => a.score - b.score);
      const best = candidates[0];
      if (!best || best.tier > 1) {
        distance = Infinity;
        break;
      }
      near ||= best.delta > 0.1 || best.tier > 0;
      distance += best.score;
      rest.splice(rest.indexOf(best.r), 1);
    }
    if (!Number.isFinite(distance)) continue;
    const extra = rest[0];
    if (
      extra &&
      (rest.some((r) => !["P", "S"].includes(r.side ?? "")) ||
        near ||
        historical)
    )
      continue;
    if (historical && near) continue;
    const key = historical
      ? "@previous"
      : near
        ? "@near"
        : rest
            .map((r) => shape(r.line))
            .sort()
            .join(" & ");
    const bucket = buckets.get(key) ?? new Map<string, Sample>();
    const fingerprint = JSON.stringify([
      canon(row.name),
      row.level,
      row.mods.map(canon).sort(),
    ]);
    if (!bucket.has(fingerprint) || bucket.get(fingerprint)!.at < ctx.at)
      bucket.set(fingerprint, {
        price: rate * row.amount,
        at: ctx.at,
        amount: row.amount,
        unit: row.unit,
        distance,
        matched: row.search?.matched ?? null,
        shown: row.search?.shown ?? null,
      });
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
      examples: [...values]
        .sort((a, b) => a.distance - b.distance || b.at - a.at)
        .slice(0, 5),
    };
    if (key === "@previous") out.previous = band;
    else if (key === "@near") out.nearby = band;
    else if (key) out.added[key] = band;
    else out.current = band;
  }
  const prior = out.previous;
  if (prior && !prior.wide) {
    const seen = new Set(
      rows
        .filter((row) => row.context.at <= now - day)
        .map((row) =>
          JSON.stringify([
            canon(row.name),
            row.level,
            row.mods.map(canon).sort(),
          ]),
        ),
    );
    const later = [...(buckets.get("") ?? [])].filter(([id]) => !seen.has(id));
    if (later.length)
      out.validation = {
        count: later.length,
        within: later.filter(
          ([, v]) => v.price >= prior.low && v.price <= prior.high,
        ).length,
      };
  }
  return out;
}
