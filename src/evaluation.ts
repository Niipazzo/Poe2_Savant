import { PriceDisplay, type DisplayRates } from "./priceDisplay";
import { eligibility, type Limits } from "./financial";
import type { Guidance } from "./strategies";
import type { MarketData } from "./market";
import { reference } from "./crafting";

type Path = {
  name: string;
  cost: number;
  outcomes: { chance: number; value: number }[];
};
export type Decision = {
  verdict: "Sell" | "Craft" | "Vendor" | "Manual Review";
  reason: string;
  action?: string;
};
export type Assessment = {
  display?: DisplayRates;
  next?: import("./nextCraft").Context;
  recipeCount?: number;
  advice?: import("./techniques").Advice;
  reportId?: number;
  budget?: {
    estimated?: boolean;
    spent: number;
    remaining: number | null;
  } | null;
  decision: Decision;
  staleAt?: number;
  estimate: { price: number; currency: string; at: number } | null;
};
const valid = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n >= 0;
export function review(reason: string): Decision {
  return { verdict: "Manual Review", reason };
}

// Fixed cost per one-step path. Outcome values are gross, including misses.
export function metrics(trade: number, path: Path): Limits | null {
  const investment = path.cost;
  if (!valid(trade) || !valid(investment) || investment === 0) return null;
  let mass = 0,
    expected = 0,
    loss = 0;
  for (const { chance, value } of path.outcomes) {
    if (!valid(chance) || chance > 1 || !valid(value)) return null;
    mass += chance;
    expected += chance * value;
    if (value < trade + investment - Number.EPSILON * (trade + investment))
      loss += chance;
  }
  if (Math.abs(mass - 1) > 1e-12) return null;
  const delta = expected / mass - trade - investment;
  const profit =
    Math.abs(delta) <= Number.EPSILON * (trade + investment) ? 0 : delta;
  const roi = (profit / investment) * 100;
  if (!Number.isFinite(roi)) return null;
  // Remove binary arithmetic noise before inclusive threshold comparisons.
  const clean = (n: number) => Number(n.toPrecision(15));
  return {
    trade,
    investment,
    profit: clean(profit),
    roi: clean(roi),
    loss: clean((loss / mass) * 100),
  };
}
export function evaluate(
  trade: number | null,
  paths: Path[] | null,
  policy: Limits,
  display = new PriceDisplay(),
): Decision {
  if (!valid(trade))
    return review("Add a sell-now estimate in Crafting → Item prices.");
  if (!paths) return review("No validated outcome distribution for this step.");
  let best: { name: string; stats: Limits } | undefined;
  for (const path of paths) {
    const stats = metrics(trade, path);
    if (!stats) return review("Check outcome probabilities, values and costs.");
    if (
      stats.profit > 0 &&
      eligibility(policy, stats).craft &&
      (!best || stats.profit > best.stats.profit)
    )
      best = { name: path.name, stats };
  }
  if (best)
    return {
      verdict: "Craft",
      action: best.name,
      reason:
        best.name +
        " · Cost " +
        display.format(best.stats.investment) +
        " · +" +
        display.format(best.stats.profit) +
        " vs selling · " +
        Number(best.stats.roi.toFixed(1)) +
        "% ROI · " +
        Number(best.stats.loss.toFixed(2)) +
        "% loss risk",
    };
  return eligibility(policy, { trade }).sell
    ? {
        verdict: "Sell",
        reason:
          display.format(trade) +
          " meets your trade minimum. No supported upgrade beats selling within your limits.",
      }
    : {
        verdict: "Vendor",
        reason:
          display.format(trade) +
          " is below your trade minimum. No supported craft qualifies.",
      };
}

// Verified 0.5.5 guaranteed life prefixes, revision 1. See docs/mod-pools.md.
// No assumed distribution inside a roll range. Compare both independent extremes.
export const body = "Essence of the Body";
export const greater = "Greater " + body;
export function assess(
  g: Guidance | undefined,
  policy: Limits,
  values: MarketData["values"],
  costs: MarketData["costs"],
  patch: string,
  display = new PriceDisplay(),
): Decision {
  if (g?.unresolved) {
    const context = !patch && !g.snapshot.patch ? " Patch unconfirmed." : "";
    if (g.fullRare && g.title) return review(g.reason + context);
    return review(
      "Some rolls are outside valuation coverage. Check the as-is price." +
        context,
    );
  }
  if (!g?.strategy || g.issue || g.outcome === "unknown")
    return review(g?.issue ?? "This item is outside verified boots coverage.");
  if (
    (patch && patch !== reference.patch) ||
    (g.snapshot.patch && g.snapshot.patch !== reference.patch)
  )
    return review("No verified crafting data for this patch.");
  const sale = values["As-is"];
  if (!valid(sale)) return evaluate(null, null, policy, display);
  if (g.snapshot.rarity === "Rare") {
    const result = evaluate(sale, [], policy, display);
    if (result.verdict === "Vendor" && !g.fullRare)
      return review(
        display.format(sale) +
          " is below your " +
          display.format(policy.trade) +
          " trade minimum. Open affixes remain. No verified odds for the next craft.",
      );
    if (result.verdict === "Vendor" && values.Checked !== sale)
      return review(
        "Check other upgrades and confirm the sale value before vendoring.",
      );
    return result;
  }
  if (g.next?.id !== "regal") return evaluate(sale, null, policy, display);
  if (!patch && !g.snapshot.patch)
    return review(
      "Confirm patch " +
        reference.patch +
        " in Market settings for the guaranteed life route.",
    );
  const a = costs[body],
    b = costs[greater];
  if (!a || !b)
    return review(
      "Add prices for Essence of the Body and Greater Essence of the Body.",
    );
  const { BodyLow, BodyHigh, GreaterLow, GreaterHigh } = values;
  if (
    !valid(BodyLow) ||
    !valid(BodyHigh) ||
    !valid(GreaterLow) ||
    !valid(GreaterHigh)
  )
    return review(
      "Add low and high sale estimates for both life tiers in Crafting → Item prices.",
    );
  if (BodyLow > BodyHigh || GreaterLow > GreaterHigh)
    return review("A low estimate exceeds its high estimate.");
  const path = (name: string, cost: number, value: number) => ({
    name,
    cost,
    outcomes: [{ chance: 1, value }],
  });
  const low = evaluate(
    sale,
    [path(body, a, BodyLow), path(greater, b, GreaterLow)],
    policy,
    display,
  );
  for (const x of [BodyLow, BodyHigh])
    for (const y of [GreaterLow, GreaterHigh]) {
      const other = evaluate(
        sale,
        [path(body, a, x), path(greater, b, y)],
        policy,
        display,
      );
      if (other.verdict !== low.verdict || other.action !== low.action)
        return review(
          "The preferred life craft or verdict changes across your estimates.",
        );
    }
  if (low.verdict === "Vendor")
    return review(
      "Life upgrades miss your limits. Other rolls remain unverified.",
    );
  return {
    ...low,
    reason:
      "Guaranteed life only · " +
      (low.action ? "Low estimate · " : "") +
      low.reason,
  };
}

export function chaosConversion(data: MarketData, now: number) {
  const rate = data.rates.find((r) => r.name === "Chaos Orb");
  const needed =
    rate?.currency === "Div"
      ? [rate, data.rates.find((r) => r.name === "Divine Orb")]
      : [rate];
  let expiry = Infinity;
  for (const r of needed) {
    if (!r)
      return {
        reason: "Missing Chaos exchange rate. Check Currencies.",
        expiry: Infinity,
      };
    const q = data.quotes.find((x) => x.name === r.name);
    if (
      r.at > now ||
      PriceDisplay.isStale(r, data.feed, now) ||
      (r.source === "GGG" &&
        (!q ||
          q.confidence === "Thin" ||
          q.confidence === "Conflict" ||
          data.feed?.legacy))
    )
      return {
        reason:
          "Check the Chaos conversion in Currencies. The rate is stale or uncertain.",
        expiry: Infinity,
      };
    expiry = Math.min(
      expiry,
      r.source === "GGG" && data.feed ? data.feed.staleAt : r.at + 3600000,
    );
  }
  return { reason: "", expiry };
}
export function assessMarket(
  data: MarketData,
  g: Guidance | undefined,
  policy: Limits,
  now: number,
  display = PriceDisplay.from(data),
): Assessment {
  const row = data.items.find((r) => r.type === "As-is");
  const estimate = row
    ? { price: row.original, currency: row.currency, at: row.at }
    : null;
  const check = (reason: string) => ({ estimate, decision: review(reason) });
  if (!data.compatible || data.scope.unit !== "Ex")
    return check("Match the market league and patch to this item.");
  if (row?.currency === "Chaos") {
    const status = chaosConversion(data, now);
    if (status.reason) return check(status.reason);
  }
  const decision = assess(
    g,
    policy,
    data.values,
    data.costs,
    data.scope.patch,
    display,
  );
  if (decision.verdict === "Manual Review" || !row) {
    const listing = data.items.find((r) => r.type === "Listing");
    if (listing && row)
      return check(
        decision.reason +
          " Listing · " +
          display.format(listing.original, listing.currency) +
          " (asking price).",
      );
    return { estimate, decision };
  }
  const checked = data.items.find((r) => r.type === "Checked");
  if (
    checked &&
    checked.at >= row.at &&
    (checked.converted === null || checked.converted !== row.converted)
  )
    return check(
      "Your latest price check conflicts with the sell-now estimate.",
    );
  const relevant = [row];
  if (checked && checked.at >= row.at) relevant.push(checked);
  const comparables = data.items.filter(
    (r) => r.type === "Sale" || r.type === "Listing",
  );
  if (decision.verdict === "Vendor") {
    if (!data.scope.patch && !g?.snapshot.patch)
      return check("Confirm the game patch before vendoring.");
    if (
      data.items.some(
        (r) =>
          (r.type === "Sale" || r.type === "Listing") &&
          (r.converted === null || r.converted >= policy.trade),
      )
    )
      return check("Comparable prices may meet your trade minimum.");
    if (!checked || checked.at < row.at)
      return check(
        "Reconfirm the current sale value against independent evidence.",
      );
    relevant.push(...comparables);
  }
  const rates: MarketData["rates"] = [];
  if (g?.next?.id === "regal") {
    for (const type of ["BodyLow", "BodyHigh", "GreaterLow", "GreaterHigh"]) {
      const item = data.items.find((r) => r.type === type);
      if (!item) return check("Missing life outcome evidence.");
      relevant.push(item);
    }
    for (const name of [body, greater]) {
      const rate = data.rates.find((r) => r.name === name);
      if (!rate) return check("Missing currency price.");
      rates.push(rate);
    }
  }
  if ([...rates, ...relevant].some((r) => r.currency === "Div")) {
    const exchange = data.rates.find((r) => r.name === "Divine Orb");
    if (!exchange) return check("Missing Divine exchange rate.");
    rates.push(exchange);
  }
  const alternatives = new Map<string, number[]>();
  for (const rate of rates) {
    if (rate.source !== "GGG") continue;
    const evidence = data.quotes.find((q) => q.name === rate.name);
    if (!evidence) continue;
    if (evidence.confidence === "Thin" || evidence.routes.every((r) => r.thin))
      return check(
        "Thin trading volume for " +
          rate.name +
          ". Confirm its price in Currencies.",
      );
    if (evidence.routes.length > 1)
      alternatives.set(
        rate.name,
        evidence.routes.map((r) => r.price),
      );
  }
  if (alternatives.size) {
    const options = (name: string) =>
      alternatives.get(name) ?? [data.costs[name] ?? null];
    for (const div of alternatives.get("Divine Orb") ?? [data.exchange]) {
      const values = { ...data.values };
      for (const item of relevant)
        if (item.currency === "Div" && div)
          values[item.type] = item.original * div;
      const converted = (r: typeof row) =>
        r.currency === "Div" && div ? r.original * div : r.converted;
      if (
        (checked &&
          checked.at >= row.at &&
          converted(checked) !== converted(row)) ||
        (decision.verdict === "Vendor" &&
          comparables.some((r) => (converted(r) ?? Infinity) >= policy.trade))
      )
        return check(
          "Exchange paths disagree on the best action. Confirm prices in Currencies.",
        );
      for (const a of options(body))
        for (const b of options(greater)) {
          const costs = { ...data.costs, [body]: a, [greater]: b };
          for (const r of rates)
            if (r.currency === "Div" && div) costs[r.name] = r.price * div;
          const other = assess(
            g,
            policy,
            values,
            costs,
            data.scope.patch,
            display,
          );
          if (
            other.verdict !== decision.verdict ||
            other.action !== decision.action
          )
            return check(
              "Exchange paths disagree on the best action. Confirm prices in Currencies.",
            );
        }
    }
  }
  const oldest = Math.min(...[...relevant, ...rates].map((r) => r.at));
  if (oldest > now)
    return check("Check the date of the saved market evidence.");
  const staleAt = oldest + 3600000;
  const stale =
    now >= staleAt ||
    rates.some(
      (r) =>
        r.source?.includes("Stale") ||
        (r.source === "GGG" && data.feed?.failed),
    );
  if (stale && rates.some((r) => r.source?.startsWith("GGG")))
    return check("Stale exchange rate. Confirm the price before acting.");
  if (stale && decision.verdict === "Vendor")
    return check("Stale evidence. Recheck value before vendoring.");
  return {
    estimate,
    ...(!stale ? { staleAt } : {}),
    decision: stale
      ? { ...decision, reason: "Stale prices · " + decision.reason }
      : decision,
  };
}

export function confidence(value: Assessment, now: number) {
  return value.decision.verdict !== "Manual Review" &&
    value.estimate &&
    value.staleAt !== undefined &&
    now < value.staleAt
    ? "Supported"
    : "Low";
}
