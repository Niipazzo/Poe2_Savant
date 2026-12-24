import { hour } from "./conversion";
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
  target: string | readonly string[],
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
  if (matches.length !== 1) return "Price unavailable";
  const from = matches[0]!.id;
  return (
    scanPrice(
      1,
      from,
      ledger,
      typeof target === "string" ? [target] : target,
      now,
      true,
      typeof target !== "string",
    ) ?? "Price unavailable"
  );
}

const symbols = new Map([
  ["Exalted Orb", "EX"],
  ["Chaos Orb", "C"],
  ["Divine Orb", "D"],
]);
export function defaultScanUnits(units: { id: string; label: string }[]) {
  return [...symbols.keys()].flatMap(
    (label) => units.find((u) => u.label === label)?.id ?? [],
  );
}
export function scanPrice(
  amount: number,
  from: string,
  ledger: Ledger,
  targets: readonly string[],
  now: number,
  allowHistorical = false,
  compact = true,
) {
  const units = exchangeUnits(ledger);
  const fx = currencyService(ledger);
  const feed = ledger.provider;
  const publicOnly = { ...ledger, manual: [] };
  let direct: ReturnType<typeof currencyService> | undefined;
  let indirect: ReturnType<typeof currencyService> | undefined;
  let fallback: string | undefined;
  // Compare before rounding. A missing tier must not hide a usable lower one.
  for (const target of [...targets].reverse()) {
    const to = units.find((u) => u.id === target);
    if (!to) continue;
    let q = fx.quote(amount, from, target, now);
    let prefix = "",
      age = "";
    if (!q.trusted) {
      if (
        !allowHistorical ||
        !feed ||
        feed.league !== ledger.league ||
        feed.patch !== ledger.patch ||
        feed.at > now ||
        now - feed.at >= 24 * hour
      )
        continue;
      direct ??= currencyService({ ...publicOnly, maxHops: 1 });
      q = direct.quote(amount, from, target, now);
      if (q.amount === null) {
        indirect ??= currencyService(publicOnly);
        q = indirect.quote(amount, from, target, now);
        if (q.confidence === "Conflict") continue;
      }
      prefix = "≈";
      if (q.reason === "Stale") {
        const minutes = Math.floor((now - feed.at) / 60000);
        age =
          " · " +
          (minutes >= 60 ? Math.floor(minutes / 60) + "h" : minutes + "m") +
          " ago";
      }
    }
    if (q.amount === null) continue;
    const label = compact ? (symbols.get(to.label) ?? to.label) : to.label;
    const value =
      prefix +
      new Intl.NumberFormat("en-US", { maximumSignificantDigits: 5 }).format(
        q.amount,
      ) +
      " " +
      label +
      age;
    if (q.amount >= 1) return value;
    fallback = value;
  }
  return fallback;
}
export const noSuggestion = "Item scanned · No suggestion";
export function quickAdvice(card: {
  amount: number | null;
  price: string;
  stale: boolean;
  verdict: string;
  action: string | null;
  plans: { id: string; name: string; inputs: string[]; recovery: unknown }[];
}) {
  if (card.amount === null) return noSuggestion;
  if (card.stale) return "Item scanned · Price outdated";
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
