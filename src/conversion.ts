export type CurrencyId = string;
export type Pair = [CurrencyId, CurrencyId, number, number];
export type Snapshot = Readonly<{ league: string; at: number }>;
export type Observation = Snapshot & { pair: Pair };
export type Route = {
  legs: Pair[];
  price: number;
  weight: number;
  capacity: number;
  thin: boolean;
};
export type Confidence =
  "Reference" | "Unpriced" | "Thin" | "Conflict" | "Single route" | "Supported";
export const hour = 3600000;
const positive = (x: number) => Number.isFinite(x) && x > 0;

// The same arithmetic applies to a market path, a manual rate and a frozen observation.
export function exchangeAmount(
  amount: number,
  source: number | null,
  target: number | null = 1,
) {
  if (
    !Number.isFinite(amount) ||
    amount < 0 ||
    source === null ||
    target === null ||
    !positive(source) ||
    !positive(target)
  )
    return null;
  const n = (amount * source) / target;
  return positive(n) || (amount === 0 && n === 0) ? n : null;
}
export function fresh(at: number, now: number) {
  return Number.isFinite(at) && at >= 0 && now >= at && now - at < hour;
}
function route(first: Pair, second?: Pair): Route | null {
  const ratio = first[3] / first[2];
  const capacity = second ? Math.min(first[2], second[2] / ratio) : first[2];
  const price = ratio * (second ? second[3] / second[2] : 1);
  if (!positive(capacity) || !positive(price)) return null;
  const legs: Pair[] = second ? [[...first], [...second]] : [[...first]];
  return {
    legs,
    price,
    weight: Math.sqrt(capacity),
    capacity,
    thin: legs.some(([, , x, y]) => Math.min(x, y) <= 1),
  };
}
// One graph per league and observed instant. Only direct or single-intermediate paths.
export function currencyBook(
  { league, at }: Snapshot,
  rows: Iterable<Observation>,
  eligible?: ReadonlySet<CurrencyId>,
) {
  const edges = new Map<string, Map<string, Pair | null>>();
  const volumes = new Map<string, number>();
  const bridges = eligible && new Set(eligible);
  function add(a: string, b: string, x: number, y: number) {
    const targets = edges.get(a) ?? new Map<string, Pair | null>();
    edges.set(a, targets);
    if (targets.has(b)) {
      const prior = targets.get(b);
      if (prior) volumes.set(a, volumes.get(a)! - prior[2]);
      targets.set(b, null);
      return;
    }
    const active = x > 0 && y > 0;
    volumes.set(a, (volumes.get(a) ?? 0) + (active ? x : 0));
    targets.set(b, active ? [a, b, x, y] : null);
  }
  for (const row of rows) {
    if (
      !league.trim() ||
      !Number.isFinite(at) ||
      at < 0 ||
      row.league !== league ||
      row.at !== at
    )
      continue;
    const [a, b, x, y] = row.pair;
    if (
      !a.trim() ||
      !b.trim() ||
      a === b ||
      ![x, y].every((n) => Number.isFinite(n) && n >= 0)
    )
      continue;
    add(a, b, x, y);
    add(b, a, y, x);
  }
  function convert(
    amount: number,
    from: string,
    to: string,
    now: number,
    allowed = bridges,
  ) {
    const targets = edges.get(from);
    if (!targets || !edges.has(to)) return null;
    const routes: Route[] = [];
    const direct = targets.get(to);
    if (from !== to) {
      if (direct) {
        const r = route(direct);
        if (r) routes.push(r);
      }
      for (const via of allowed ?? targets.keys()) {
        if (via === from || via === to) continue;
        const first = targets.get(via),
          second = edges.get(via)?.get(to);
        if (first && second) {
          const r = route(first, second);
          if (r) routes.push(r);
        }
      }
    }
    const ordered = routes.slice().sort((a, b) => a.price - b.price);
    const low = ordered[0],
      high = ordered.at(-1);
    if (from !== to && (!low || !high)) return null;
    // Preserve the observed square-root bottleneck weighted median, including outliers for review.
    let remaining = ordered.reduce((total, x) => total + x.weight, 0) / 2;
    const selected = ordered.find((x) => (remaining -= x.weight) <= 0) ?? high;
    const price = selected?.price ?? 1;
    const converted = exchangeAmount(amount, price);
    if (converted === null) return null;
    const confidence: Confidence = !selected
      ? "Reference"
      : high && low && high.price > low.price * 1.2
        ? "Conflict"
        : selected.thin
          ? "Thin"
          : routes.length === 1
            ? "Single route"
            : "Supported";
    const liquidity = selected?.capacity ?? null;
    return {
      league,
      at,
      amount: converted,
      price,
      confidence,
      routes,
      route: [from, ...(selected?.legs.map((l) => l[1]) ?? [])],
      liquidity,
      trusted:
        fresh(at, now) &&
        confidence !== "Conflict" &&
        confidence !== "Thin" &&
        (!liquidity || amount <= liquidity),
    };
  }
  return { convert, volumes: volumes as ReadonlyMap<string, number> };
}
export type CurrencyBook = ReturnType<typeof currencyBook>;

export function staleRate(
  rate: { at: number; source: string },
  feed: { failed: boolean; staleAt: number } | null | undefined,
  now: number,
) {
  if (!(rate.at >= 0 && rate.at <= now) || rate.source.includes("Stale"))
    return true;
  if (rate.source === "GGG" && feed) return feed.failed || now >= feed.staleAt;
  return !fresh(rate.at, now);
}

export function supportedConfidence(value: string | undefined) {
  return (
    value === "Supported" || value === "Single route" || value === "Reference"
  );
}
