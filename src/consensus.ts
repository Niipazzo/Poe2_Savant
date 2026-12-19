import type { TradePair } from "./records";
import { names, displayName } from "./exchangeCatalogue";
export { displayName } from "./exchangeCatalogue";

const currency = "Metadata/Items/Currency/";
const prefix = currency + "Currency";
const exalt = prefix + "AddModToRare";
const bridges = new Set([prefix + "ModValues", prefix + "RerollRare"]);
import {
  currencyBook,
  type Confidence,
  type Route,
  type Snapshot,
} from "./conversion";
export type MarketQuote = {
  id: string;
  name: string;
  units: number | null;
  liquidity?: number | null;
  price: number | null;
  routes: Route[];
  confidence: Confidence;
};

// The market panel retains the reviewed bridge policy. The book can target any registered ID.
export function exchangeBook(pairs: TradePair[], scope: Snapshot) {
  return currencyBook(
    scope,
    pairs.map((pair) => ({ ...scope, pair })),
  );
}
export function priceMarkets(
  pairs: TradePair[],
  lastSeen: Record<string, number> = {},
  scope: Snapshot = { league: "offline", at: 0 },
): MarketQuote[] {
  return projectBook(exchangeBook(pairs, scope), lastSeen, scope.at);
}
export type ProjectionPolicy = {
  reference: string;
  bridges?: Set<string>;
  maxHops?: number;
};
export function projectBook(
  book: ReturnType<typeof exchangeBook>,
  lastSeen: Record<string, number>,
  at: number,
  registry: ReadonlyMap<string, string> = names,
  policy: ProjectionPolicy = { reference: exalt, bridges, maxHops: 2 },
): MarketQuote[] {
  const ids = new Set([...Object.keys(lastSeen), ...book.volumes.keys()]);
  const result: MarketQuote[] = [];
  for (const id of ids) {
    const units = book.volumes.get(id) ?? null;
    const q = units
      ? book.convert(
          1,
          id,
          policy.reference,
          at,
          policy.bridges,
          policy.maxHops ?? 4,
        )
      : null;
    result.push({
      id,
      name: registry.get(id) ?? id,
      units,
      liquidity: q?.liquidity ?? null,
      price: q?.price ?? null,
      routes: q?.routes ?? [],
      confidence: q?.confidence ?? "Unpriced",
    });
  }
  return result.sort(byVolume);
}
export function byVolume(
  a: Pick<MarketQuote, "units" | "id" | "name">,
  b: Pick<MarketQuote, "units" | "id" | "name">,
) {
  return (
    (b.units ?? -1) - (a.units ?? -1) ||
    displayName(a.id).localeCompare(displayName(b.id)) ||
    a.id.localeCompare(b.id)
  );
}
