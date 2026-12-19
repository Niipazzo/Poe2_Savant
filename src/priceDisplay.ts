import { legacyUnits } from "./currencyDefaults";
import { currencyService } from "./currencyService";
import { exchangeAmount, staleRate } from "./conversion";
import { convert, currencyPrice, type Unit } from "./prices";
import type { MarketEvidence as MarketData } from "./marketEvidence";

export type SmallUnit = "Ex" | "Chaos";
export type DisplayRates = {
  account?: string;
  target?: string;
  factors?: Record<string, { rate: number | null; label: string }>;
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
  static isStale = staleRate;
  static from(
    data: Pick<MarketData, "rates" | "exchange" | "ledger"> &
      Partial<Pick<MarketData, "scope">>,
    small: SmallUnit = "Ex",
  ) {
    const chaos = data.rates.find((r) => r.name === legacyUnits.Chaos);
    const l = data.ledger,
      account = data.scope?.accounting || l?.account || "Ex",
      target = data.scope?.display || data.scope?.accounting || l?.account;
    const factors: NonNullable<DisplayRates["factors"]> = {};
    if (l) {
      const fx = currencyService(l);
      const byId = new Map(
        Object.entries(l.names).map(([name, id]) => [id, name]),
      );
      for (const token of Object.values(l.names)) {
        const id = fx.resolve(token);
        if (!id) continue;
        const name = byId.get(id)!;
        const result = fx.quote(1, id, target || account, Date.now());
        factors[token] = {
          label:
            !data.scope?.accounting &&
            !data.scope?.display &&
            id === legacyUnits.reference &&
            l.labels[name] === legacyUnits.Ex
              ? "Ex"
              : (l.labels[name] ?? name),
          rate: result.trusted ? result.amount : null,
        };
      }
    }
    return new PriceDisplay({
      account,
      ...(target ? { target } : {}),
      ...(l ? { factors } : {}),
      small,
      divine: data.exchange,
      chaos: l
        ? null
        : chaos
          ? convert(chaos.price, chaos.currency, "Ex", data.exchange)
          : null,
    });
  }
  amount(
    n: number,
    source: Unit = this.rates.account ?? "Ex",
  ): { value: number; unit: Unit } {
    const { divine, chaos, small } = this.rates;
    const { target, factors } = this.rates;
    const factor = factors?.[source];
    if (target || !["Ex", "Div", "Chaos"].includes(source)) {
      const value = exchangeAmount(n, factor?.rate ?? null);
      if (value === null) return { value: n, unit: factor?.label ?? source };
      if (target) return { value, unit: factors?.[target]?.label ?? target };
      return this.amount(value, "Ex");
    }
    const ex = convert(n, source, "Ex", divine);
    if (ex === null) return { value: n, unit: source };
    const div = convert(ex, "Ex", "Div", divine);
    if (div !== null && div >= 1) return { value: div, unit: "Div" };
    const smallAmount = exchangeAmount(ex, 1, chaos);
    if (small === "Chaos" && smallAmount !== null)
      return { value: smallAmount, unit: "Chaos" };
    return { value: ex, unit: "Ex" };
  }
  format(
    n: number | null,
    source: Unit = this.rates.account ?? "Ex",
    fixed = false,
  ) {
    if (n === null || !Number.isFinite(n)) return "Unknown";
    const { value, unit } =
      source === "Chaos" && !this.rates.target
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
