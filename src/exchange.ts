import type { Feed, Knowledge } from "./records";
import { exchangeLeague, type Price } from "./prices";

const endpoint = "https://web.poecdn.com/api/currency-exchange/poe2/";
const id = "ggg:poe2:currency:" + exchangeLeague;
const hour = 3600000;
export function feedStatus(feed: Feed) {
  const checked = feed.checked ?? feed.at;
  return {
    at: feed.at,
    checked,
    staleAt: checked + hour,
    next: feed.next,
    failed: feed.failed,
    count: feed.prices.length,
    legacy: feed.prices.every((p) => p.legacy),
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
export function parseOverview(data: unknown, end: number): Price[] {
  if (
    !object(data) ||
    data.next_change_id !== end ||
    !Array.isArray(data.markets)
  )
    throw Error("No completed hour");
  const quotes = new Map<string, Map<string, number>>();
  for (const m of data.markets as unknown[]) {
    if (
      !object(m) ||
      m.league !== exchangeLeague ||
      !Array.isArray(m.market_pair) ||
      !object(m.volume_traded)
    )
      continue;
    const pair = m.market_pair as unknown[];
    for (const [a, b] of [
      [pair[0], pair[1]],
      [pair[1], pair[0]],
    ]) {
      if (
        typeof a !== "string" ||
        typeof b !== "string" ||
        !a.startsWith(prefix) ||
        !b.startsWith(prefix)
      )
        continue;
      const name = currency(a),
        unit = currency(b);
      const x = m.volume_traded[a],
        y = m.volume_traded[b];
      if (
        !name ||
        name === unit ||
        (unit !== "Exalted Orb" && unit !== "Divine Orb") ||
        !positive(x) ||
        !positive(y) ||
        !Number.isSafeInteger(x) ||
        !Number.isSafeInteger(y)
      )
        continue;
      const map = quotes.get(name) ?? new Map<string, number>();
      if (map.has(unit)) throw Error("Duplicate market");
      map.set(unit, y / x);
      quotes.set(name, map);
    }
  }
  const rate = quotes.get("Divine Orb")?.get("Exalted Orb");
  if (!rate) throw Error("Missing Divine exchange");
  const prices: Price[] = [{ name: "Exalted Orb", price: 1, currency: "Ex" }];
  for (const [name, map] of quotes) {
    if (name === "Exalted Orb") continue;
    const price = map.get("Exalted Orb") ?? (map.get("Divine Orb") ?? 0) * rate;
    if (positive(price)) prices.push({ name, price, currency: "Ex" });
  }
  return prices;
}
type Store = {
  get: (kind: "feed", id: string) => Promise<Knowledge | undefined>;
  save: (rows: Feed[]) => Promise<void>;
};
export async function savedPrices(db: Store) {
  const current = await db.get("feed", id);
  const row =
    current ??
    (await db.get("feed", "poe.ninja:poe2:currency:" + exchangeLeague));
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
  return row?.kind === "feed" && row.league === exchangeLeague
    ? row
    : undefined;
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
        const prices: Feed["prices"] = parseOverview(
          await response.json(),
          end,
        );
        // A partial response must not erase a currency or give its old quote a new date.
        if (old) {
          const current = new Set(prices.map((price) => price.name));
          for (const prior of old.prices) {
            if (
              !current.has(prior.name) &&
              Object.values(ids).includes(prior.name)
            )
              prices.push({ ...prior, retainedAt: prior.retainedAt ?? old.at });
          }
        }
        row = {
          kind: "feed",
          id,
          league: exchangeLeague,
          at: end * 1000,
          checked: received,
          next,
          failed: false,
          etag: response.headers.get("etag") ?? "",
          prices,
        };
      }
    } catch {
      row = {
        kind: "feed",
        id,
        league: exchangeLeague,
        at: old?.at ?? 0,
        checked: old?.checked ?? old?.at ?? 0,
        next: now() + Math.max(300000, wait),
        failed: true,
        etag: old?.etag ?? "",
        prices: old?.prices ?? [],
      };
    }
    await db.save([row]);
    return row;
  }
  return (now?: number) =>
    (pending ??= refresh(now).finally(() => {
      pending = undefined;
    }));
}
