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
function route(path: Pair[], manual: ReadonlySet<Pair>): Route | null {
  let price = 1,
    capacity = Infinity;
  for (const p of path) {
    if (!manual.has(p)) capacity = Math.min(capacity, p[2] / price);
    price *= p[3] / p[2];
    if (!(capacity > 0) || !positive(price)) return null;
  }
  const legs = path.map((p): Pair => [...p]);
  return {
    legs,
    price,
    weight: Number.isFinite(capacity) ? Math.sqrt(capacity) : 1,
    capacity,
    thin: path.some((p) => p && !manual?.has(p) && Math.min(p[2], p[3]) <= 1),
  };
}
// One graph per league and observed instant. Prefer established direct and single-bridge evidence.
export function currencyBook(
  { league, at }: Snapshot,
  rows: Iterable<Observation & { manual?: boolean }>,
  eligible?: ReadonlySet<CurrencyId>,
) {
  const manual = new Set<Pair>();
  const priority = new Map<Pair, number>();
  const edges = new Map<string, Map<string, Pair | null>>();
  const volumes = new Map<string, number>();
  const bridges = eligible && new Set(eligible);
  function add(a: string, b: string, x: number, y: number, fixed = false) {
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
    const pair: Pair = [a, b, x, y];
    if (fixed) {
      manual.add(pair);
      priority.set(pair, priority.size);
    }
    targets.set(b, active ? pair : null);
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
    add(a, b, x, y, row.manual);
    add(b, a, y, x, row.manual);
  }
  function convert(
    amount: number,
    from: string,
    to: string,
    now: number,
    allowed = bridges,
    maxHops = 2,
  ) {
    if (!Number.isSafeInteger(maxHops) || maxHops < 1 || maxHops > 8)
      return null;
    const targets = edges.get(from);
    if (!targets || !edges.has(to)) return null;
    const routes: Route[] = [];
    const direct = targets.get(to);
    let preferred: Route | undefined;
    let rank = Infinity;
    if (from !== to) {
      if (direct) {
        const r = route([direct], manual);
        if (r) {
          routes.push(r);
          if (manual.has(direct)) {
            preferred = r;
            rank = priority.get(direct)!;
          }
        }
      }
      if (maxHops >= 2)
        for (const via of allowed ?? targets.keys()) {
          if (via === from || via === to) continue;
          const first = targets.get(via),
            second = edges.get(via)?.get(to);
          if (first && second) {
            const r = route([first, second], manual);
            if (r) {
              routes.push(r);
              if (
                manual.has(first) &&
                manual.has(second) &&
                priority.get(first)! < rank
              ) {
                preferred = r;
                rank = priority.get(first)!;
              }
            }
          }
        }
    }

    // When the ordinary market has no route, compare every equally short
    // path. Exhaustion is unknown, never a quote from a truncated sample.
    if (!routes.length && from !== to && maxHops > 2) {
      const distance = new Map([[to, 0]]),
        queue = [to];
      for (const id of queue) {
        const d = distance.get(id)! + 1;
        if (d > maxHops || d > (distance.get(from) ?? maxHops)) break;
        for (const [next, pair] of edges.get(id) ?? []) {
          if (
            !pair ||
            distance.has(next) ||
            (allowed && next !== from && !allowed.has(next))
          )
            continue;
          distance.set(next, d);
          queue.push(next);
        }
      }
      let budget = 10000;
      function visit(id: string, path: Pair[]): boolean {
        if (--budget < 0) return false;
        if (id === to) {
          const candidate = route(path, manual);
          if (candidate) routes.push(candidate);
          return true;
        }
        for (const [next, pair] of edges.get(id) ?? []) {
          if (
            pair &&
            distance.get(next) === distance.get(id)! - 1 &&
            !visit(next, [...path, pair])
          )
            return false;
        }
        return true;
      }
      if (distance.has(from) && !visit(from, [])) return null;
    }
    const ordered = routes.slice().sort((a, b) => a.price - b.price);
    const low = ordered[0],
      high = ordered.at(-1);
    if (from !== to && (!low || !high)) return null;
    // Preserve the observed square-root bottleneck weighted median, including outliers for review.
    let remaining = ordered.reduce((total, x) => total + x.weight, 0) / 2;
    const selected =
      preferred ?? ordered.find((x) => (remaining -= x.weight) <= 0) ?? high;
    const price = selected?.price ?? 1;
    const converted = exchangeAmount(amount, price);
    if (converted === null) return null;
    const confidence: Confidence = !selected
      ? "Reference"
      : high && low && high.price > low.price * 1.2
        ? "Conflict"
        : selected.thin || amount > selected.capacity
          ? "Thin"
          : routes.length === 1
            ? "Single route"
            : "Supported";
    const liquidity =
      selected && Number.isFinite(selected.capacity) ? selected.capacity : null;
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
  if (!fresh(rate.at, now) || rate.source.includes("Stale")) return true;
  if (rate.source === "GGG" && feed) return feed.failed || now >= feed.staleAt;
  return false;
}

export function supportedConfidence(value: string | undefined) {
  return (
    value === "Supported" || value === "Single route" || value === "Reference"
  );
}
