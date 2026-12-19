import { legacyUnits } from "./currencyDefaults";
import { currencyService } from "./currencyService";
import { supportedConfidence } from "./conversion";
import { parseItem } from "./parser";
import { displayName } from "./exchangeCatalogue";
import { PriceDisplay, type SmallUnit } from "./priceDisplay";
import type { MarketData } from "./market";

export type TradeScan = {
  review?: string;
  status: "Trade";
  name: string;
  level: number | null;
};
export type PriceResult = {
  status: "Price";
  name: string;
  price: string;
  stale: boolean;
  review?: string;
};
export function parseScan(
  text: string,
  index?: import("./identities").Acquisition,
) {
  const parsed = parseItem(text, index);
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
    Partial<
      Pick<MarketData, "feed" | "quotes" | "labels" | "scope" | "ledger">
    >,
  aliases: ReadonlyMap<string, string>,
  now: number,
  small?: SmallUnit,
): PriceResult | null {
  const target = key(scan.name);
  const qualified = scan.level ? target + " (level " + scan.level + ")" : null;
  const matches = new Map<string, MarketData["rates"][number]>();
  for (const rate of data.rates) {
    if (matches.has(rate.name)) continue;
    const names = [
      rate.name,
      data.labels?.[rate.name],
      aliases.get(rate.name),
      displayName(rate.name),
    ];
    if (names.some((n) => n && (key(n) === target || key(n) === qualified)))
      matches.set(rate.name, rate);
  }
  if (data.ledger) {
    const l = data.ledger,
      fx = currencyService(l);
    const entries = Object.entries(l.names).filter(([name]) =>
      [name, l.labels[name], aliases.get(name)].some(
        (n) => n && key(n) === target,
      ),
    );
    if (entries.length > 1) return null;
    if (entries.length === 1) {
      const id = entries[0]![1],
        targetId = data.scope?.display || data.scope?.accounting || l.account;
      const q = fx.quote(1, id, targetId, now);
      if (q.amount !== null)
        return {
          status: "Price",
          name: scan.name,
          price: PriceDisplay.from(data, small).format(
            q.amount,
            targetId,
            true,
          ),
          stale: q.reason === "Stale",
          ...(!q.trusted ? { review: "Manual Review" } : {}),
        };
      return {
        status: "Price",
        name: scan.name,
        price: "Unavailable",
        stale: false,
        review: "Manual Review",
      };
    }
  }
  const [r] = matches.values();
  if (matches.size !== 1 || !r) return null;
  const display = PriceDisplay.from(data, small);
  const unit = display.amount(r.price, r.currency).unit;
  const aged = (row: typeof r) => PriceDisplay.isStale(row, data.feed, now);
  const divisor = data.rates.find((row) => row.name === legacyUnits.Div);
  const chaos =
    unit === "Chaos" &&
    data.rates.find((row) => row.name === legacyUnits.Chaos);
  const uncertain = [r, divisor, chaos].some(
    (row) =>
      row &&
      row.source === "GGG" &&
      (!data.feed ||
        data.feed.legacy ||
        !supportedConfidence(
          data.quotes?.find((q) => q.name === row.name)?.confidence,
        )),
  );
  return {
    ...(uncertain ? { review: "Manual Review" } : {}),
    status: "Price",
    name: scan.name,
    price: display.format(r.price, r.currency, true),
    stale: aged(r) || !!(divisor && aged(divisor)) || !!(chaos && aged(chaos)),
  };
}
