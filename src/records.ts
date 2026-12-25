import { validSession, type Session } from "./sessions";
import type { Price } from "./prices";
type Fields = Record<string, string | number | boolean>;
export type Context = {
  category: string;
  name: string;
  base: string | null;
  level: number;
  rarity: string;
  affix: string | null;
  tier: number | null;
  evidence: string | null;
  properties: string[];
  requirements: string[];
  restrictions: string[];
};
export type Stat = {
  count: number;
  added: boolean;
  ranges: [number, number][];
};
type Quote = { source: string; at: number };
export type TradePair = import("./conversion").Pair;
export type Feed = {
  leagues?: string[];
  pairs?: number;
  items?: number;
  kind: "feed";
  id: string;
  league: string;
  at: number;
  checked?: number;
  retryUntil?: number;
  next: number;
  failed: boolean;
  etag: string;
  prices: (Price & { legacy?: boolean; retainedAt?: number })[];
};
export type Knowledge = {
  id: string;
  league?: string;
  patch?: string;
  source?: string;
} & (
  | { kind: "craft"; state: Session }
  | Feed
  | { kind: "digest"; league: string; at: number; pairs: TradePair[] }
  | { kind: "catalogue"; league: string; lastSeen: Record<string, number> }
  | { kind: "base"; name: string; classification: string; properties: Fields }
  | {
      kind: "modifier";
      classification: string;
      metadata: Fields;
      verified: boolean;
    }
  | {
      kind: "observation";
      line?: number;
      text: string;
      values: number[];
      item: string;
      identity?: string;
      context?: Context;
      at: number;
    }
  | ({
      kind: "market";
      currencyId?: string;
      equipment: string;
      corrects?: string;
      stateKey?: string;
      purpose?: string;
      note?: string;
      price: number;
      currency: string;
    } & Quote)
  | ({
      kind: "currency";
      resourceId?: string;
      quoteId?: string;
      pair: string;
      rate: number;
    } & Quote)
  | {
      kind: "session";
      initial: string;
      current: string;
      valuation: number | null;
      spent: number;
      currency: string;
    }
  | {
      kind: "history";
      session: string;
      action: string;
      cost: number;
      currency: string;
      outcome: string;
      at: number;
    }
);
export type Observation = Extract<Knowledge, { kind: "observation" }>;
export type Kind = Knowledge["kind"];
export type EvidencePage = {
  counts: Record<string, number>;
  items: Knowledge[];
};
export type Request =
  | { op: "completed"; offset: number }
  | {
      op: "gameScans";
      league: string;
      patch: string;
      variant: [string, string] | null;
    }
  | { op: "recheck"; patch: string; revision: string }
  | { op: "page"; mode: string; offset: number }
  | { op: "sales"; keys: string[] }
  | { op: "rates"; league: string; patch: string }
  | { op: "ready" | "close" }
  | { op: "observe"; rows: Observation[] }
  | { op: "save"; rows: Knowledge[] }
  | { op: "get" | "find"; kind: Kind; key: string };
const text = (v: unknown) =>
  typeof v === "string" && v.trim().length > 0 && !v.includes("\0");
const amount = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0;
const fields = (v: unknown) =>
  typeof v === "object" &&
  v !== null &&
  Object.getPrototypeOf(v) === Object.prototype &&
  Object.values(v).every(
    (x: unknown) => typeof x === "boolean" || text(x) || Number.isFinite(x),
  );

function validContext(value: unknown) {
  if (typeof value !== "object" || value === null) return false;
  const c = value as Record<string, unknown>;
  return (
    [c.name, c.rarity, c.category].every(text) &&
    [c.base, c.affix, c.evidence].every((x) => x === null || text(x)) &&
    amount(c.level) &&
    Number.isSafeInteger(c.level) &&
    (c.tier === null || (amount(c.tier) && Number.isSafeInteger(c.tier))) &&
    [c.properties, c.requirements, c.restrictions].every(
      (x) => Array.isArray(x) && x.every(text),
    )
  );
}
export function isRecord(input: unknown): input is Knowledge {
  if (typeof input !== "object" || input === null) return false;
  const r = input as Record<string, unknown>;
  if (
    !text(r.id) ||
    ![r.league, r.patch, r.source].every((v) => v === undefined || text(v))
  )
    return false;
  const dated = amount(r.at) && Number.isSafeInteger(r.at);
  switch (r.kind) {
    case "craft":
      return validSession(r.state);
    case "digest":
      return (
        dated &&
        text(r.league) &&
        r.id === "poe2:" + String(r.at) + ":" + String(r.league) &&
        Array.isArray(r.pairs) &&
        r.pairs.length > 0 &&
        r.pairs.every(
          (v: unknown) =>
            Array.isArray(v) &&
            v.length === 4 &&
            text(v[0]) &&
            text(v[1]) &&
            v[0] < v[1] &&
            v
              .slice(2)
              .every((n: unknown) => amount(n) && Number.isSafeInteger(n)),
        )
      );
    case "catalogue":
      return (
        text(r.league) &&
        r.id === "poe2:" + String(r.league) &&
        fields(r.lastSeen) &&
        Object.entries(r.lastSeen as Record<string, unknown>).every(
          ([key, v]) => text(key) && amount(v) && Number.isSafeInteger(v),
        )
      );
    case "feed":
      return (
        dated &&
        text(r.league) &&
        (r.leagues === undefined ||
          (Array.isArray(r.leagues) && r.leagues.every(text))) &&
        (r.items === undefined || amount(r.items)) &&
        (r.pairs === undefined || amount(r.pairs)) &&
        amount(r.next) &&
        (r.retryUntil === undefined || amount(r.retryUntil)) &&
        (r.checked === undefined || amount(r.checked)) &&
        typeof r.failed === "boolean" &&
        typeof r.etag === "string" &&
        Array.isArray(r.prices) &&
        r.prices.every(
          (v: unknown) =>
            v !== null &&
            typeof v === "object" &&
            "name" in v &&
            text(v.name) &&
            "price" in v &&
            amount(v.price) &&
            v.price > 0 &&
            (!("legacy" in v) || typeof v.legacy === "boolean") &&
            (!("retainedAt" in v) || amount(v.retainedAt)) &&
            "currency" in v &&
            (v.currency === "Ex" || v.currency === "Div"),
        )
      );
    case "base":
      return text(r.name) && text(r.classification) && fields(r.properties);
    case "modifier":
      return (
        text(r.classification) &&
        fields(r.metadata) &&
        typeof r.verified === "boolean"
      );
    case "observation":
      return (
        text(r.text) &&
        text(r.item) &&
        (r.identity === undefined || text(r.identity)) &&
        (r.context === undefined || validContext(r.context)) &&
        Array.isArray(r.values) &&
        Array.from(r.values).every(Number.isFinite) &&
        dated
      );
    case "market":
      return (
        text(r.equipment) &&
        (r.stateKey === undefined || text(r.stateKey)) &&
        (r.purpose === undefined || text(r.purpose)) &&
        (r.note === undefined || text(r.note)) &&
        amount(r.price) &&
        (r.currencyId === undefined || text(r.currencyId)) &&
        text(r.currency) &&
        text(r.source) &&
        dated
      );
    case "currency":
      return (
        (r.quoteId === undefined || text(r.quoteId)) &&
        (r.resourceId === undefined || text(r.resourceId)) &&
        text(r.pair) &&
        amount(r.rate) &&
        r.rate > 0 &&
        text(r.source) &&
        dated
      );
    case "session":
      return (
        text(r.initial) &&
        text(r.current) &&
        (r.valuation === null || amount(r.valuation)) &&
        amount(r.spent) &&
        text(r.currency)
      );
    case "history":
      return (
        text(r.session) &&
        text(r.action) &&
        amount(r.cost) &&
        text(r.currency) &&
        text(r.outcome) &&
        dated
      );
    default:
      return false;
  }
}
