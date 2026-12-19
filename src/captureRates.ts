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
    const confidence = data.quotes.find((q) => q.name === name)?.confidence;
    const trusted =
      !staleRate(r, data.feed, now) &&
      (source === "manual" ||
        source === "paste" ||
        (source === "GGG" &&
          !!data.feed &&
          !data.feed.legacy &&
          supportedConfidence(confidence)));
    result.push({
      name,
      price,
      currency,
      source,
      at,
      trusted,
      ...(source === "GGG" && data.feed
        ? { expiresAt: data.feed.staleAt }
        : {}),
    });
  }
  return result;
}
export function capturedAmount(ctx: Context, amount: number, unit: string) {
  if (unit === "Exalted") return exchangeAmount(amount, 1);
  function rate(name: string) {
    const rows = ctx.rates?.filter((r) => r.name === name);
    const r = rows?.[0];
    if (
      !r ||
      rows.length !== 1 ||
      (r.source === "GGG"
        ? !(
            r.at >= 0 &&
            r.at <= ctx.at &&
            r.expiresAt !== undefined &&
            ctx.at < r.expiresAt
          )
        : !fresh(r.at, ctx.at)) ||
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
  const source = rate(currency(unit));
  if (!source) return null;
  if (source.currency === "Ex") return exchangeAmount(amount, source.price);
  if (source.currency !== "Div") return null;
  const div = rate("Divine Orb");
  if (
    !div ||
    div.currency !== "Ex" ||
    Math.floor(source.at / 3600000) !== Math.floor(div.at / 3600000)
  )
    return null;
  const price = exchangeAmount(source.price, div.price);
  return exchangeAmount(amount, price);
}
