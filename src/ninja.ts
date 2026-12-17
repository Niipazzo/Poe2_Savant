import type { Feed, Knowledge } from "./records";
import { ninjaLeague, type Price } from "./prices";

const endpoint =
  "https://poe.ninja/poe2/api/economy/exchange/current/overview?league=Conquerors%20of%20Wraeclast&type=Currency";
const id = "poe.ninja:poe2:currency:" + ninjaLeague;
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
  };
}
const object = (x: unknown): x is Record<string, unknown> =>
  x !== null && typeof x === "object";
const positive = (x: unknown): x is number =>
  typeof x === "number" && Number.isFinite(x) && x > 0;

export function parseOverview(data: unknown): Price[] {
  if (
    !object(data) ||
    !object(data.core) ||
    data.core.primary !== "divine" ||
    !object(data.core.rates) ||
    !positive(data.core.rates.exalted) ||
    !Array.isArray(data.lines) ||
    !Array.isArray(data.items)
  )
    throw Error("Unsupported exchange format");
  const exchange = data.core.rates.exalted;
  const names = new Map<string, string>();
  for (const item of data.items as unknown[]) {
    if (
      !object(item) ||
      typeof item.id !== "string" ||
      typeof item.name !== "string" ||
      !item.name.trim() ||
      item.name.length > 120 ||
      names.has(item.id)
    )
      throw Error("Invalid currency");
    names.set(item.id, item.name);
  }
  const seen = new Set<string>();
  const prices: Price[] = [];
  for (const line of data.lines as unknown[]) {
    if (
      !object(line) ||
      typeof line.id !== "string" ||
      !positive(line.primaryValue)
    )
      throw Error("Invalid rate");
    const name = names.get(line.id);
    if (!name || seen.has(name)) throw Error("Unmatched price");
    seen.add(name);
    if (line.id === "divine") {
      if (name !== "Divine Orb" || line.primaryValue !== 1)
        throw Error("Invalid primary");
      prices.push({ name, price: exchange, currency: "Ex" });
    } else if (line.id === "exalted") {
      if (
        name !== "Exalted Orb" ||
        Math.abs(exchange * line.primaryValue - 1) > 0.02
      )
        throw Error("Invalid exchange rate");
      prices.push({ name, price: 1, currency: "Ex" });
    } else prices.push({ name, price: line.primaryValue, currency: "Div" });
  }
  if (
    !seen.has("Divine Orb") ||
    !seen.has("Exalted Orb") ||
    !seen.has("Orb of Augmentation") ||
    prices.length !== names.size
  )
    throw Error("Incomplete overview");
  return prices;
}

type Store = {
  get: (kind: "feed", id: string) => Promise<Knowledge | undefined>;
  save: (rows: Feed[]) => Promise<void>;
};
export async function savedPrices(db: Store) {
  const row = await db.get("feed", id);
  return row?.kind === "feed" && row.league === ninjaLeague ? row : undefined;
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
export function loadPrices(db: Store, request: typeof fetch = fetch) {
  let pending: Promise<Feed> | undefined;
  async function refresh(fixed?: number) {
    const old = await savedPrices(db);
    const now = () => fixed ?? Date.now();
    if (old && old.next > now()) return old;
    let wait = 0;
    let row: Feed;
    try {
      const response = await request(endpoint, {
        redirect: "error",
        signal: AbortSignal.timeout(12000),
        headers: {
          "User-Agent":
            "PoE2-Savant/0.1.0 (+https://github.com/Niipazzo/Poe2_Savant/issues)",
          Accept: "application/json",
          ...(old?.etag ? { "If-None-Match": old.etag } : {}),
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
      if (response.status === 304 && old?.prices.length)
        row = {
          ...old,
          checked: received,
          etag: response.headers.get("etag") ?? old.etag,
          next,
          failed: false,
        };
      else {
        if (
          response.status !== 200 ||
          !response.headers.get("content-type")?.includes("application/json") ||
          Number(response.headers.get("content-length")) > 2000000
        )
          throw Error("Exchange unavailable");
        const prices: Feed["prices"] = parseOverview(await response.json());
        // A partial response must not erase a currency or give its old quote a new date.
        if (old) {
          const current = new Set(prices.map((price) => price.name));
          for (const prior of old.prices) {
            if (!current.has(prior.name))
              prices.push({ ...prior, retainedAt: prior.retainedAt ?? old.at });
          }
        }
        row = {
          kind: "feed",
          id,
          league: ninjaLeague,
          at: received,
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
        league: ninjaLeague,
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
