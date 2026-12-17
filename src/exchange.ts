import type { Feed, Knowledge, TradePair } from "./records";
import { exchangeLeague, type Price } from "./prices";

const endpoint = "https://web.poecdn.com/api/currency-exchange/poe2/";
const feedKey = (league: string) => "ggg:poe2:currency:" + league;
const hour = 3600000;
export function feedStatus(feed: Feed) {
  const checked = feed.checked ?? feed.at;
  const retained =
    feed.prices.length > 0 &&
    feed.prices.every((p) => p.retainedAt !== undefined || p.legacy);
  const quoteAt = retained
    ? Math.max(...feed.prices.map((p) => p.retainedAt ?? feed.at))
    : feed.at;
  return {
    at: quoteAt,
    checked,
    staleAt: retained ? 0 : checked + hour,
    next: feed.next,
    failed: feed.failed,
    league: feed.league,
    leagues: feed.leagues,
    items: feed.items,
    pairs: feed.pairs,
    count: feed.prices.length,
    legacy: feed.prices.length > 0 && feed.prices.every((p) => p.legacy),
  };
}
const object = (x: unknown): x is Record<string, unknown> =>
  x !== null && typeof x === "object";
const positive = (x: unknown): x is number =>
  typeof x === "number" && Number.isFinite(x) && x > 0;

import { ids } from "./prices";
const prefix = "Metadata/Items/Currency/";
function currency(id: string) {
  const code = id.slice(prefix.length);
  if (code === "StrongboxKey") return ids.StrongboxKey;
  if (!code.startsWith("Currency") || code === "CurrencyStrongboxKey") return;
  const key = code.slice(8);
  return Object.hasOwn(ids, key) ? ids[key] : undefined;
}
function readMarkets(data: unknown, end: number) {
  if (
    !object(data) ||
    data.next_change_id !== end ||
    !Array.isArray(data.markets)
  )
    throw Error("No completed hour");
  const groups = new Map<string, Map<string, TradePair>>();
  for (const m of data.markets as unknown[]) {
    if (
      !object(m) ||
      typeof m.league !== "string" ||
      !m.league.trim() ||
      m.league.includes("\0") ||
      /\(PL\d+\)/i.test(m.league) ||
      !Array.isArray(m.market_pair) ||
      m.market_pair.length !== 2 ||
      !object(m.volume_traded)
    )
      continue;
    const [a, b] = m.market_pair as unknown[];
    if (
      typeof a !== "string" ||
      typeof b !== "string" ||
      a === b ||
      ![a, b].every((v) => v.trim() && !v.includes("\0"))
    )
      continue;
    const x = m.volume_traded[a],
      y = m.volume_traded[b];
    if (
      typeof x !== "number" ||
      x < 0 ||
      typeof y !== "number" ||
      y < 0 ||
      !Number.isSafeInteger(x) ||
      !Number.isSafeInteger(y)
    )
      continue;
    const pair: TradePair = a < b ? [a, b, x, y] : [b, a, y, x];
    const group = groups.get(m.league) ?? new Map<string, TradePair>();
    const key = pair[0] + "\0" + pair[1];
    if (group.has(key)) throw Error("Duplicate market");
    group.set(key, pair);
    groups.set(m.league, group);
  }
  if (!groups.size) throw Error("No public markets");
  return groups;
}
export function parseOverview(data: unknown, end: number) {
  const group = readMarkets(data, end).get(exchangeLeague);
  if (!group) throw Error("Missing league");
  return pricePairs([...group.values()]);
}
function pricePairs(pairs: TradePair[]): Price[] {
  const quotes = new Map<string, Map<string, number>>();
  for (const [a, b, x, y] of pairs) {
    // A listed market can have stock but no trades during this hour.
    if (!x || !y) continue;
    if (!a.startsWith(prefix) || !b.startsWith(prefix)) continue;
    const left = currency(a),
      right = currency(b);
    if (!left || !right || left === right) continue;
    for (const [name, unit, price] of [
      [left, right, y / x],
      [right, left, x / y],
    ] as const) {
      if (unit !== "Exalted Orb" && unit !== "Divine Orb") continue;
      const map = quotes.get(name) ?? new Map<string, number>();
      map.set(unit, price);
      quotes.set(name, map);
    }
  }
  const rate = quotes.get("Divine Orb")?.get("Exalted Orb");
  if (!rate) return [];
  const prices: Price[] = [{ name: "Exalted Orb", price: 1, currency: "Ex" }];
  for (const [name, map] of quotes) {
    if (name === "Exalted Orb") continue;
    const price = map.get("Exalted Orb") ?? (map.get("Divine Orb") ?? 0) * rate;
    if (positive(price)) prices.push({ name, price, currency: "Ex" });
  }
  return prices;
}
type Store = {
  get: (
    kind: "feed" | "catalogue",
    id: string,
  ) => Promise<Knowledge | undefined>;
  save: (rows: Knowledge[]) => Promise<void>;
};
export async function savedPrices(db: Store, league = exchangeLeague) {
  const id = feedKey(league);
  const current = await db.get("feed", id);
  const row =
    current ??
    (league !== exchangeLeague
      ? undefined
      : await db.get("feed", "poe.ninja:poe2:currency:" + exchangeLeague));
  if (row?.kind === "feed" && row.id.startsWith("poe.ninja"))
    return {
      ...row,
      next: 0,
      etag: "",
      prices: row.prices.map((p) => ({
        ...p,
        legacy: true,
        retainedAt: p.retainedAt ?? row.at,
      })),
    };
  return row?.kind === "feed" && row.league === league ? row : undefined;
}

async function importHour(
  db: Store,
  old: Feed | undefined,
  data: unknown,
  end: number,
  checked: number,
  next: number,
) {
  const groups = readMarkets(data, end),
    at = end * 1000;
  if (old && old.at > at && (old.leagues || !old.prices.every((p) => p.legacy)))
    throw Error("Out of order hour");
  const leagues = [
    ...new Set([...(old?.leagues ?? []), ...groups.keys()]),
  ].sort();
  const rows: Knowledge[] = [];
  let primary: Feed | undefined;
  for (const league of new Set([exchangeLeague, ...leagues])) {
    const prior =
      league === exchangeLeague ? old : await savedPrices(db, league);
    const pairs = [...(groups.get(league)?.values() ?? [])];
    let items = prior?.items ?? 0;
    if (pairs.length) {
      const key = "poe2:" + league;
      const previous = await db.get("catalogue", key);
      const lastSeen = new Map(
        Object.entries(previous?.kind === "catalogue" ? previous.lastSeen : {}),
      );
      for (const [a, b] of pairs)
        for (const item of [a, b])
          lastSeen.set(item, Math.max(lastSeen.get(item) ?? 0, at));
      items = lastSeen.size;
      rows.push(
        {
          kind: "catalogue",
          id: key,
          league,
          lastSeen: Object.fromEntries(lastSeen),
        },
        { kind: "digest", id: "poe2:" + at + ":" + league, league, at, pairs },
      );
    }
    const prices: Feed["prices"] = pricePairs(pairs);
    const current = new Set(prices.map((p) => p.name));
    for (const p of prior?.prices ?? [])
      if (prior && !current.has(p.name))
        prices.push({ ...p, retainedAt: p.retainedAt ?? prior.at });
    const row: Feed = {
      kind: "feed",
      id: feedKey(league),
      league,
      at,
      checked,
      next,
      failed: false,
      etag: "",
      prices,
      leagues,
      items,
      pairs: pairs.length,
    };
    if (league === exchangeLeague) primary = row;
    rows.push(row);
  }
  if (!primary) throw Error("Missing primary feed");
  return { primary, rows };
}
function delay(headers: Headers, now: number) {
  const retry = headers.get("retry-after") ?? "";
  const retryMs = /^\d+$/.test(retry)
    ? Number(retry) * 1000
    : Date.parse(retry) - now;
  const age =
    Number(headers.get("cache-control")?.match(/\bmax-age=(\d+)/i)?.[1] ?? 0) *
    1000;
  return Math.max(age, Number.isFinite(retryMs) ? retryMs : 0);
}
export function loadPrices(db: Store, request?: typeof fetch) {
  let pending: Promise<Feed> | undefined;
  async function refresh(fixed?: number) {
    const old = await savedPrices(db);
    const now = () => fixed ?? Date.now();
    if (old && old.next > now()) return old;
    let wait = 0;
    let row: Feed;
    let batch: Knowledge[] | undefined;
    try {
      const end = Math.floor(now() / hour) * 3600;
      const response = await (request ?? fetch)(endpoint + (end - 3600), {
        redirect: "error",
        signal: AbortSignal.timeout(12000),
        headers: {
          "User-Agent":
            "OAuth poe2-savant/0.1.0 (contact: https://github.com/Niipazzo/Poe2_Savant/issues)",
          Accept: "application/json",
        },
      });
      const received = now();
      wait = delay(response.headers, received);
      if (
        response.headers
          .get("cache-control")
          ?.toLowerCase()
          .includes("no-store")
      )
        throw Error("Uncacheable");
      const next = received + Math.max(hour, wait);
      {
        if (
          response.status !== 200 ||
          !response.headers.get("content-type")?.includes("application/json") ||
          Number(response.headers.get("content-length")) > 24000000
        )
          throw Error("Exchange unavailable");
        const result = await importHour(
          db,
          old,
          await response.json(),
          end,
          received,
          next,
        );
        row = result.primary;
        batch = result.rows;
      }
    } catch {
      row = {
        ...old,
        kind: "feed",
        id: feedKey(exchangeLeague),
        league: exchangeLeague,
        at: old?.at ?? 0,
        checked: old?.checked ?? old?.at ?? 0,
        next: now() + Math.max(300000, wait),
        failed: true,
        etag: old?.etag ?? "",
        prices: old?.prices ?? [],
      };
    }
    await db.save(batch ?? [row]);
    return row;
  }
  return (now?: number) =>
    (pending ??= refresh(now).finally(() => {
      pending = undefined;
    }));
}
