import type { Limits } from "./financial";
export type Tree =
  | { value: number; success: boolean }
  | { cost: number; branches: { p: number; next: Tree }[] };
const valid = (n: number) => Number.isFinite(n) && n >= 0;
const clean = (n: number) => Number(n.toPrecision(14));
export function returns(sale: number, tree: Tree) {
  if (!valid(sale)) return null;
  let end = 0,
    spend = 0,
    max = 0,
    success = 0,
    loss = 0,
    nodes = 0;
  function visit(node: Tree, p: number, cost: number, depth: number): boolean {
    if (++nodes > 5000 || depth > 12) return false;
    if ("value" in node) {
      if (!valid(node.value)) return false;
      end += p * node.value;
      spend += p * cost;
      max = Math.max(max, cost);
      if (node.success) success += p;
      if (
        clean(node.value - sale - cost) <
        -Number.EPSILON * Math.max(sale + cost, 1)
      )
        loss += p;
      return true;
    }
    return (
      valid(node.cost) &&
      Math.abs(node.branches.reduce((n, b) => n + b.p, 0) - 1) < 1e-12 &&
      node.branches.every(
        (b) =>
          valid(b.p) &&
          b.p <= 1 &&
          (!b.p || visit(b.next, p * b.p, cost + node.cost, depth + 1)),
      )
    );
  }
  if (!visit(tree, 1, 0, 0) || ![end, spend, max].every(valid)) return null;
  const profit = clean(clean(end) - clean(sale + spend));
  const roi = spend ? clean((profit / spend) * 100) : null;
  if (roi !== null && !Number.isFinite(roi)) return null;
  return {
    end: clean(end),
    spend: clean(spend),
    max: clean(max),
    profit,
    roi,
    success: clean(success * 100),
    loss: clean(loss * 100),
  };
}
export function breakEven(
  sale: number,
  cost: number,
  hit: number,
  miss: number,
) {
  if (![sale, cost, hit, miss].every(valid) || hit <= miss || hit < sale + cost)
    return null;
  return Math.max(0, (sale + cost - miss) / (hit - miss));
}
type Offer = { id: string; tree: Tree | null; uncertain?: boolean };
export function rank(
  sale: number,
  offers: Offer[],
  policy: Limits,
  remaining: number | null,
  pin: string,
) {
  const rows = offers
    .map((o) => {
      const stats = o.tree && returns(sale, o.tree);
      const reason =
        o.uncertain || !stats
          ? "Manual Review"
          : remaining === null
            ? "Unknown spend"
            : stats.max > Math.min(remaining, policy.investment)
              ? "Over budget"
              : stats.loss > policy.loss
                ? "Loss risk"
                : stats.profit <= 0 || stats.profit < policy.profit
                  ? "Insufficient profit"
                  : stats.roi !== null && stats.roi < policy.roi
                    ? "Low ROI"
                    : stats.end < policy.trade
                      ? "Below trade minimum"
                      : "";
      return { id: o.id, stats, reason };
    })
    .sort(
      (a, b) =>
        Number(!!a.reason) - Number(!!b.reason) ||
        (b.stats?.profit ?? -Infinity) - (a.stats?.profit ?? -Infinity),
    );
  const best = rows.find((r) => !r.reason)?.id ?? null;
  return {
    rows,
    best,
    selected: pin
      ? (rows.find((r) => !r.reason && r.id === pin)?.id ?? null)
      : best,
  };
}
