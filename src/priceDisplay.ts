import { convert, currencyPrice, type Unit } from "./prices";
import type { MarketEvidence as MarketData } from "./marketEvidence";

export type SmallUnit = "Ex" | "Chaos";
export type DisplayRates = {
  small: SmallUnit;
  divine: number | null;
  chaos: number | null;
};
const plain = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
// Only presentation crosses this boundary. Calculations and stored prices retain their units.
export class PriceDisplay {
  readonly rates: DisplayRates;
  constructor(rates?: DisplayRates) {
    this.rates = rates ?? { small: "Ex", divine: null, chaos: null };
  }
  static isStale(
    rate: { at: number; source: string },
    feed: { failed: boolean; staleAt: number } | null | undefined,
    now: number,
  ) {
    if (rate.source.includes("Stale")) return true;
    if (rate.source === "GGG" && feed)
      return feed.failed || now >= feed.staleAt;
    return now - rate.at >= 3600000;
  }
  static from(
    data: Pick<MarketData, "rates" | "exchange">,
    small: SmallUnit = "Ex",
  ) {
    const chaos = data.rates.find((r) => r.name === "Chaos Orb");
    return new PriceDisplay({
      small,
      divine: data.exchange,
      chaos: chaos
        ? convert(chaos.price, chaos.currency, "Ex", data.exchange)
        : null,
    });
  }
  amount(
    n: number,
    source: Unit = "Ex",
  ): { value: number; unit: Unit | "Chaos" } {
    const { divine, chaos, small } = this.rates;
    const ex = convert(n, source, "Ex", divine);
    if (ex === null) return { value: n, unit: source };
    const div = convert(ex, "Ex", "Div", divine);
    if (div !== null && div >= 1) return { value: div, unit: "Div" };
    if (
      small === "Chaos" &&
      chaos !== null &&
      chaos > 0 &&
      Number.isFinite(ex / chaos)
    )
      return { value: ex / chaos, unit: "Chaos" };
    return { value: ex, unit: "Ex" };
  }
  format(n: number | null, source: Unit | "Chaos" = "Ex", fixed = false) {
    if (n === null || !Number.isFinite(n)) return "Unknown";
    const { value, unit } =
      source === "Chaos"
        ? { value: Math.abs(n), unit: source }
        : this.amount(Math.abs(n), source);
    return (
      (n < 0 ? "−" : "") +
      (fixed
        ? currencyPrice(value, unit)
        : (value > 0 && value < 0.005 ? "<0.01" : plain.format(value)) +
          " " +
          unit)
    );
  }
}
