import type { Price, Scope, Unit, Valuation } from "./prices";

// Consumers need the observations and confidence, never a provider digest or storage row.
export type MarketEvidence = {
  scope: Scope;
  bounds?: import("./valueEvidence").ValuationFact[];
  sales?: Array<MarketEvidence["items"][number] & { state: string }>;
  ledger?: import("./currencyService").Ledger | null;
  conversions?: Record<string, import("./currencyService").Conversion>;
  compatible: boolean;
  rates: (Price & { at: number; source: string })[];
  feed: { failed: boolean; staleAt: number; legacy: boolean } | null;
  quotes: {
    name: string;
    confidence: string;
    liquidity?: number | null;
    routes: { thin: boolean; price: number }[];
  }[];
  items: {
    type: Valuation;
    conversion?: import("./currencyService").Conversion;
    currencyId?: string;
    original: number;
    gross?: number;
    converted: number | null;
    currency: Unit;
    at: number;
  }[];
  exchange: number | null;
  values: Partial<Record<Valuation, number | null>>;
  costs: Record<string, number | null>;
};
