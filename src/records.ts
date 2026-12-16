type Fields = Record<string, string | number | boolean>;
type Quote = { source: string; at: number };
export type Knowledge = {
  id: string;
  league?: string;
  patch?: string;
  source?: string;
} & (
  | { kind: "base"; name: string; classification: string; properties: Fields }
  | {
      kind: "modifier";
      classification: string;
      metadata: Fields;
      verified: boolean;
    }
  | {
      kind: "observation";
      text: string;
      values: number[];
      item: string;
      at: number;
    }
  | ({
      kind: "market";
      equipment: string;
      price: number;
      currency: string;
    } & Quote)
  | ({ kind: "currency"; pair: string; rate: number } & Quote)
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
export type Kind = Knowledge["kind"];
export type Request =
  | { op: "ready" | "close" }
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
        Array.isArray(r.values) &&
        Array.from(r.values).every(Number.isFinite) &&
        dated
      );
    case "market":
      return (
        text(r.equipment) &&
        amount(r.price) &&
        text(r.currency) &&
        text(r.source) &&
        dated
      );
    case "currency":
      return (
        text(r.pair) && amount(r.rate) && r.rate > 0 && text(r.source) && dated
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
