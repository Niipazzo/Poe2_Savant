import { fresh } from "./conversion";
export type ValueScope = { context: string; state: string; currencyId: string };
export type ValuationFact = ValueScope & {
  source: string;
  at: number;
  kind: "sale" | "ask" | "estimate" | "range";
  low: number;
  high: number;
  confirmed: boolean;
};
export type ValueProvider = (
  scope: Readonly<ValueScope>,
) => readonly ValuationFact[];
// A provider may abstain. A material conflict is never resolved by trying a cheaper provider.
export function resolveValue(
  scope: ValueScope,
  now: number,
  providers: readonly ValueProvider[],
) {
  const rows = providers
    .flatMap((read) => read(scope))
    .filter(
      (r) =>
        r.context === scope.context &&
        r.state === scope.state &&
        r.currencyId === scope.currencyId &&
        fresh(r.at, now) &&
        r.at <= now &&
        r.confirmed &&
        r.source.trim() &&
        r.kind !== "ask",
    );
  for (const kind of ["sale", "range", "estimate"] as const) {
    const matches = rows.filter((r) => r.kind === kind);
    if (!matches.length) continue;
    if (
      matches.some(
        (r) =>
          !Number.isFinite(r.low) ||
          !Number.isFinite(r.high) ||
          r.low < 0 ||
          r.low > r.high ||
          (kind !== "range" && r.high !== r.low),
      )
    )
      return null;
    const low = Math.max(...matches.map((r) => r.low)),
      high = Math.min(...matches.map((r) => r.high));
    if (low > high) return null;
    return {
      ...scope,
      kind,
      low,
      high,
      at: Math.min(...matches.map((r) => r.at)),
      sources: matches.map((r) => r.source),
      confidence: kind === "sale" ? "Observed" : "Estimated",
    };
  }
  return null;
}
