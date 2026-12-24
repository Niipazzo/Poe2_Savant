import { currencyBook, exchangeAmount, fresh, type Pair } from "./conversion";
export function combinedTotal(
  lines: {
    rate: { price: number; expires: number } | undefined;
    quantity: number;
  }[],
  now: number,
) {
  let sum = 0;
  for (const line of lines) {
    const cost = paymentTotal(line.rate, line.quantity, now);
    if (cost === null) return null;
    sum += cost;
  }
  return sum > 1e12 ? null : Number(sum.toPrecision(8));
}
export function paymentTotal(
  rate: { price: number; expires: number } | undefined,
  quantity: number,
  now: number,
) {
  if (
    !rate ||
    now >= rate.expires ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > 100000
  )
    return null;
  const total = rate.price * quantity;
  return Number.isFinite(total) && total > 0
    ? Number(total.toPrecision(8))
    : null;
}
export type Money = { currencyId: string; amount: number };
export type ProviderSnapshot = {
  league: string;
  patch: string;
  at: number;
  pairs: Pair[];
  failed?: boolean;
  expiresAt?: number;
};
export type CurrencyProvider = (scope: {
  league: string;
  patch: string;
}) => Promise<ProviderSnapshot | null>;
export type Ledger = {
  maxHops?: number;
  bridges?: string[];
  league: string;
  patch: string;
  account: string;
  names: Record<string, string>;
  labels: Record<string, string>;
  manual: { from: string; to: string; price: number; at: number }[];
  provider: ProviderSnapshot | null;
};
export function currencyService(l: Ledger) {
  const ids = new Set(Object.values(l.names));
  function resolve(token: string) {
    return ids.has(token) ? token : undefined;
  }
  const provider =
    l.provider?.league === l.league && l.provider.patch === l.patch
      ? l.provider
      : null;
  const snapshot = { league: l.league || "local", at: 0 };
  const key = (a: string, b: string) => JSON.stringify([a, b].sort());
  const conflicts = new Set<string>();
  const fixed = new Map<string, Ledger["manual"][number]>();
  for (const r of l.manual) {
    const k = key(r.from, r.to);
    if (!ids.has(r.from) || !ids.has(r.to)) continue;
    const prior = fixed.get(k);
    if (!prior || prior.at < r.at) fixed.set(k, r);
  }

  const pairs = (provider?.pairs ?? []).filter(([a, b, x, y]) => {
    if (!ids.has(a) || !ids.has(b)) return false;
    const k = key(a, b),
      m = fixed.get(k);
    if (!m) return true;
    const ratio = (a === m.from ? y / x : x / y) / m.price;
    if (
      provider &&
      Math.abs(provider.at - m.at) < 3600000 &&
      (ratio > 1.2 || ratio < 1 / 1.2)
    )
      conflicts.add(k);
    return false;
  });
  const allowed = l.bridges ? new Set(l.bridges) : undefined;
  const book = currencyBook(snapshot, [
    ...pairs.map((pair) => ({ ...snapshot, pair })),
    ...[...fixed.values()].map((m) => ({
      ...snapshot,
      pair: [m.from, m.to, 1, m.price] as Pair,
      manual: true,
    })),
  ]);
  function quote(amount: number, source: string, target: string, now: number) {
    const from = resolve(source),
      to = resolve(target);
    const unavailable = {
      currencyId: to ?? target,
      amount: null,
      route: [] as string[],
      at: 0,
      liquidity: null,
      confidence: "Unpriced",
      trusted: false,
      reason: "Missing",
    };
    if (!from || !to || exchangeAmount(amount, 1) === null) return unavailable;
    if (from === to)
      return {
        ...unavailable,
        amount,
        route: [from],
        at: now,
        confidence: "Reference",
        trusted: true,
        reason: "",
      };
    const q = book.convert(amount, from, to, 0, allowed, l.maxHops ?? 4);
    if (!q) return unavailable;
    let at = Infinity,
      reason = q.trusted ? "" : String(q.confidence);
    if (conflicts.has(key(from, to))) reason = "Conflict";
    for (let i = 1; i < q.route.length; i++) {
      const k = key(q.route[i - 1]!, q.route[i]!);
      const manual = fixed.get(k);
      const observed = manual?.at ?? provider?.at ?? -1;
      at = Math.min(at, observed);
      if (conflicts.has(k)) reason = "Conflict";
      if (
        !fresh(observed, now) ||
        (!manual &&
          (provider?.failed || now >= (provider?.expiresAt ?? Infinity)))
      )
        reason = "Stale";
    }
    return {
      currencyId: to,
      amount: q.amount,
      route: q.route,
      at,
      liquidity: q.liquidity,
      confidence: q.confidence,
      trusted: !reason,
      reason,
    };
  }
  return { resolve, quote };
}
export type Conversion = ReturnType<
  ReturnType<typeof currencyService>["quote"]
>;

export function coversInputs(
  conversions: Record<string, Conversion> | undefined,
  names: string[],
  quantities: number[] = [],
) {
  if (!conversions || !Object.keys(conversions).length) return true;
  const totals = new Map<string, number>();
  for (const [i, name] of names.entries()) {
    const q = conversions[name];
    const amount = (totals.get(name) ?? 0) + (quantities[i] ?? 1);
    if (
      !q?.trusted ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      (q.liquidity !== null && amount > q.liquidity)
    )
      return false;
    totals.set(name, amount);
  }
  return true;
}
