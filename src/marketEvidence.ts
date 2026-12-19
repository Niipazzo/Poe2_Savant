import type { Price, Scope, Unit, Valuation } from "./prices";

// Consumers need the observations and confidence, never a provider digest or storage row.
export type MarketEvidence = {
  scope: Scope;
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
    original: number;
    converted: number | null;
    currency: Unit | "Chaos";
    at: number;
  }[];
  exchange: number | null;
  values: Partial<Record<Valuation, number | null>>;
  costs: Record<string, number | null>;
};
