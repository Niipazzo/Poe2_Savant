import { parseItem } from "./parser";
import { displayName } from "./exchangeCatalogue";
import { convert, currencyPrice } from "./prices";
import type { MarketData } from "./market";

export type TradeScan = { status: "Trade"; name: string; level: number | null };
export type PriceResult = {
  status: "Price";
  name: string;
  price: string;
  stale: boolean;
};
export function parseScan(text: string) {
  const parsed = parseItem(text);
  if (parsed.status !== "Unsupported") return parsed;
  const lines = text
    .trim()
    .split(/\r?\n/)
    .map((x) => x.trim());
  const name = lines[2];
  if (
    !name ||
    lines[3] !== "--------" ||
    !/^Item Class: .+/.test(lines[0] ?? "") ||
    !/^Rarity: (Currency|Gem|Normal|Unique|Divination Card|Stackable Currency)$/.test(
      lines[1] ?? "",
    )
  )
    return parsed;
  const level = lines
    .map((l) => /^(?:Gem )?Level: (\d+)\b/.exec(l)?.[1])
    .find(Boolean);
  return {
    status: "Trade",
    name,
    level: level ? Number(level) : null,
  } satisfies TradeScan;
}
function key(text: string) {
  return text.normalize("NFKC").replace(/[’']/g, "").toLowerCase().trim();
}
export function priceScan(
  scan: TradeScan,
  data: Pick<MarketData, "rates" | "exchange"> &
    Partial<Pick<MarketData, "feed">>,
  aliases: ReadonlyMap<string, string>,
  now: number,
): PriceResult | null {
  const target = key(scan.name);
  const qualified = scan.level ? target + " (level " + scan.level + ")" : null;
  const matches = new Map<string, MarketData["rates"][number]>();
  for (const rate of data.rates) {
    if (matches.has(rate.name)) continue;
    const names = [rate.name, aliases.get(rate.name), displayName(rate.name)];
    if (names.some((n) => n && (key(n) === target || key(n) === qualified)))
      matches.set(rate.name, rate);
  }
  const [r] = matches.values();
  if (matches.size !== 1 || !r) return null;
  const ex = convert(r.price, r.currency, "Ex", data.exchange);
  const div = convert(r.price, r.currency, "Div", data.exchange);
  const useDiv = div !== null && (div >= 1 || ex === null);
  const aged = (row: typeof r) =>
    now - row.at >= 3600000 ||
    row.source.includes("Stale") ||
    (row.source === "GGG" &&
      !!data.feed &&
      (data.feed.failed || now >= data.feed.staleAt));
  const divisor = data.rates.find((row) => row.name === "Divine Orb");
  return {
    status: "Price",
    name: scan.name,
    price: useDiv ? currencyPrice(div, "Div") : currencyPrice(ex, "Ex"),
    stale: aged(r) || !!(divisor && aged(divisor)),
  };
}
