import { currencyService, type Ledger } from "./currencyService";
import { describeItem, names } from "./exchangeCatalogue";
import type { TradeScan } from "./scanPrice";
const order = new Map([...names.keys()].map((id, i) => [id, i]));
export function groupUnits(units: { id: string; label: string }[]) {
  return units
    .map((u) => ({ ...u, category: describeItem(u.id).category }))
    .sort((a, b) => {
      if (a.category !== b.category)
        return a.category === "Currency"
          ? -1
          : b.category === "Currency"
            ? 1
            : a.category.localeCompare(b.category);
      return (
        (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity) ||
        a.label.localeCompare(b.label)
      );
    });
}
export function exchangeUnits(ledger: Ledger) {
  return groupUnits(
    Object.entries(ledger.names).map(([name, id]) => ({
      id,
      label: ledger.labels[name] ?? name,
    })),
  );
}
const normalize = (s: string) =>
  s.normalize("NFKC").replace(/[’']/g, "").trim().toLowerCase();
export function tradePrice(
  scan: TradeScan,
  ledger: Ledger,
  target: string,
  now: number,
) {
  const units = exchangeUnits(ledger);
  const key = normalize(scan.name);
  const find = (token: string) =>
    units.filter(
      (u) => normalize(u.label) === token || normalize(u.id) === token,
    );
  const ranked = scan.level ? find(key + " (level " + scan.level + ")") : [];
  const matches = ranked.length ? ranked : find(key);
  const to = units.find((u) => u.id === target);
  if (matches.length !== 1 || !to) return "Price unavailable";
  const q = currencyService(ledger).quote(1, matches[0]!.id, target, now);
  if (!q.trusted || q.amount === null) return "Price unavailable";
  return (
    new Intl.NumberFormat("en-US", { maximumSignificantDigits: 5 }).format(
      q.amount,
    ) +
    " " +
    to.label
  );
}
export function quickAdvice(card: {
  amount: number | null;
  price: string;
  stale: boolean;
  verdict: string;
  action: string | null;
  plans: { id: string; name: string; inputs: string[]; recovery: unknown }[];
}) {
  if (card.stale || card.amount === null)
    return "Price unavailable · Check app";
  if (card.verdict === "Sell") return card.price;
  const plan = card.plans.find((p) => p.id === card.action);
  const input = plan?.inputs[0];
  return (
    card.price +
    " · " +
    (card.verdict === "Craft" &&
    plan &&
    !plan.recovery &&
    plan.inputs.length === 1 &&
    input &&
    input.length <= 24
      ? "Use " + input
      : "Check app")
  );
}
