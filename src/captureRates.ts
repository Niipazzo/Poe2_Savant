import { legacyUnits, historicalAliases } from "./currencyDefaults";
import { currencyService } from "./currencyService";
import { units, type Context } from "./capture";
import {
  exchangeAmount,
  fresh,
  staleRate,
  supportedConfidence,
} from "./conversion";
import type { MarketEvidence } from "./marketEvidence";

const names = new Map([
  ["Alchemy", "Orb of Alchemy"],
  ["Annulment", "Orb of Annulment"],
  ["Mirror", "Mirror of Kalandra"],
]);
function currency(unit: string) {
  return names.get(unit) ?? unit + " Orb";
}
const supported = new Set(units.map(currency));

// Keep the original observations. Never fill a gap in a capture with a later quote.
export function captureRates(
  data: MarketEvidence,
  now: number,
): Context["rates"] {
  const seen = new Set<string>();
  const result: Context["rates"] = [];
  for (const r of data.rates) {
    if (!supported.has(r.name) || seen.has(r.name)) continue;
    seen.add(r.name);
    const { name, price, currency, source, at } = r;
    const quote = data.quotes.find((q) => q.name === name);
    const trusted =
      !staleRate(r, data.feed, now) &&
      (source === "manual" ||
        source === "paste" ||
        (source === "GGG" &&
          !!data.feed &&
          !data.feed.legacy &&
          supportedConfidence(quote?.confidence) &&
          quote?.liquidity != null &&
          quote.liquidity >= 1));
    result.push({
      name,
      price,
      currency,
      source,
      at,
      trusted,
      ...(source === "GGG" && data.feed
        ? { expiresAt: data.feed.staleAt, liquidity: quote?.liquidity ?? 0 }
        : {}),
    });
  }
  return result;
}
export function capturedAmount(
  ctx: Context,
  amount: number,
  unit: string,
  target = ctx.ledger?.account ?? "Ex",
) {
  if (ctx.ledger) {
    const l = ctx.ledger;
    if (ctx.league !== l.league || ctx.patch !== l.patch) return null;
    const fx = currencyService(l);
    const q = fx.quote(
      amount,
      fx.resolve(unit) ??
        l.names[historicalAliases[unit] ?? unit] ??
        l.names[currency(unit)] ??
        "",
      target,
      ctx.at,
    );
    return q.trusted ? q.amount : null;
  }
  if (target !== "Ex" && target !== legacyUnits.reference) return null;
  if (unit === "Exalted") return exchangeAmount(amount, 1);
  function rate(name: string, quantity: number) {
    const rows = ctx.rates?.filter((r) => r.name === name);
    const r = rows?.[0];
    if (
      !r ||
      rows.length !== 1 ||
      !fresh(r.at, ctx.at) ||
      (r.source === "GGG" &&
        !(
          r.expiresAt !== undefined &&
          ctx.at < r.expiresAt &&
          r.liquidity !== undefined &&
          quantity <= r.liquidity
        )) ||
      r.trusted === false ||
      !(
        r.source === "manual" ||
        r.source === "paste" ||
        (r.source === "GGG" && r.trusted)
      )
    )
      return;
    return r;
  }
  const source = rate(currency(unit), amount);
  if (!source) return null;
  if (source.currency === "Ex") return exchangeAmount(amount, source.price);
  if (source.currency !== "Div") return null;
  const quantity = exchangeAmount(amount, source.price);
  if (quantity === null) return null;
  const div = rate(legacyUnits.Div, quantity);
  if (
    !div ||
    div.currency !== "Ex" ||
    Math.floor(source.at / 3600000) !== Math.floor(div.at / 3600000)
  )
    return null;
  const price = exchangeAmount(source.price, div.price);
  return exchangeAmount(amount, price);
}
