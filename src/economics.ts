import {
  chance,
  legalPrograms,
  type View,
  type RollModel,
} from "./actionPools";
import { currencyService, coversInputs, type Money } from "./currencyService";
import { saleConflict } from "./decisions";
import { fresh } from "./conversion";
import type { MarketEvidence } from "./marketEvidence";
import type { Limits } from "./financial";
import { returns, rank, type Tree } from "./returns";
import type { Decision } from "./evaluation";
import { continuation, stateKey, reviewedPaths } from "./valuationState";
import type { Equipment } from "./crafting";
import { resolveValue } from "./valueEvidence";
import { cost } from "./actionPrograms";

export type OutcomeEvidence = {
  actionId: string;
  context: string;
  item: string;
  at: number;
  model: RollModel;
  recovery?: { tier: string; proof: OutcomeEvidence };
  values: Record<string, Money>;
  intervals?: Record<string, NonNullable<ReturnType<typeof resolveValue>>>;
};
export function equipmentValue(data: MarketEvidence, now: number) {
  const current = data.items
    .filter((r) => fresh(r.at, now))
    .sort((a, b) => b.at - a.at);
  const rows = current.filter(
    (r) =>
      r.converted !== null &&
      Number.isFinite(r.converted) &&
      r.converted >= 0 &&
      (!r.conversion ||
        (r.conversion.trusted &&
          (r.conversion.route.length === 1 || fresh(r.conversion.at, now)))),
  );
  const sale = rows.find((r) => r.type === "Sale"),
    estimate = rows.find((r) => r.type === "As-is"),
    check = rows.find((r) => r.type === "Checked");
  const gross = (r: MarketEvidence["items"][number]) => r.gross ?? r.converted!;
  const source = sale ?? estimate;
  const currencyId = data.ledger?.account ?? data.scope.unit;
  const scope = {
    context: JSON.stringify(data.scope),
    state: "current",
    currencyId,
  };
  const exact =
    source &&
    resolveValue(scope, now, [
      () => [
        {
          ...scope,
          kind: sale ? "sale" : "estimate",
          source: source.type,
          at: source.at,
          low: source.converted ?? NaN,
          high: source.converted ?? NaN,
          confirmed:
            !!sale ||
            (!!check &&
              check.at >= source.at &&
              check.converted === source.converted),
        },
      ],
    ]);
  const amount = exact?.low ?? source?.converted;
  const reason = !data.compatible
    ? "Item scope mismatch"
    : current.some(
          (r) =>
            ["Sale", "As-is", "Checked"].includes(r.type) &&
            !rows.includes(r) &&
            (r.type !== "Checked" || !source || r.at >= source.at),
        )
      ? "Unreliable sale conversion"
      : !source || amount == null || !Number.isFinite(amount) || amount < 0
        ? "Missing current sale evidence"
        : saleConflict(gross(source), [
              ...(check && check.at >= source.at ? [gross(check)] : []),
              ...(sale
                ? rows
                    .filter((r) => r.type === "Sale" || r.type === "As-is")
                    .map(gross)
                : []),
            ])
          ? "Conflicting sale evidence"
          : !sale &&
              (!check || check.at < source.at || check.converted !== amount)
            ? "Unconfirmed player estimate"
            : "";
  return {
    amount:
      reason === "Conflicting sale evidence" ||
      reason === "Unreliable sale conversion"
        ? null
        : (amount ?? null),
    currencyId,
    at: source?.at ?? null,
    source: source?.type ?? null,
    confidence: reason ? "Low" : "Supported",
    reason,
    asks: rows.filter((r) => r.type === "Listing").map((r) => r.converted),
  };
}
export const policies = {
  valuation: equipmentValue,
  probability: chance,
  economics: returns,
  risk: rank,
};
export function compareEvidence(
  view: View,
  market: MarketEvidence,
  context: string,
  item: string,
  now: number,
  prices: MarketEvidence["costs"],
  limits: Limits,
  budget: number | null,
  proofs: OutcomeEvidence[],
  rules = policies,
) {
  const valuation = rules.valuation(market, now),
    sale = valuation.amount;
  const available = proofs.length ? legalPrograms(view) : [];
  const fx = market.ledger && currencyService(market.ledger);
  const economics = proofs.map((proof) => {
    const id = proof.actionId;
    const fail = (reason: string) => ({ id, reason, stats: null, tree: null });
    const entry = available.find((r) => r.program.id === id);
    if (
      !entry ||
      entry.program.change ||
      entry.program.rescan ||
      entry.pool.uncertain.length ||
      proofs.filter((p) => p.actionId === id).length !== 1
    )
      return fail("Unsupported action");
    if (
      !fx ||
      !market.ledger ||
      proof.item !== item ||
      proof.context !== context ||
      !fresh(proof.at, now) ||
      sale === null ||
      valuation.reason
    )
      return fail("Missing scoped evidence");
    const inputs = entry.program.inputs.map((i) => i.name),
      spend = cost(inputs, prices);
    if (
      !spend ||
      !market.conversions ||
      !inputs.every((n) => market.conversions?.[n]?.trusted) ||
      !coversInputs(market.conversions, inputs)
    )
      return fail("Unverified cost");
    const branches: { p: number; next: Tree }[] = [],
      stopBranches: typeof branches = [];
    let recovery: string | undefined;
    for (const t of entry.pool.rows) {
      const odds = rules.probability(
        entry.pool,
        t.group,
        proof.model,
        undefined,
        t.id,
      );
      if (
        odds.value === null ||
        odds.kind === "Estimated" ||
        t.adds.some((tag) => !view.input!.tags.includes(tag))
      )
        return fail("Incomplete probability coverage");
      if (!odds.value) continue;
      const observed = proof.values[t.id];
      const q =
        observed &&
        fx.quote(
          observed.amount,
          observed.currencyId,
          market.ledger.account,
          now,
        );
      if (!q?.trusted || q.amount === null)
        return fail("Missing outcome value");
      let next: Tree = { value: q.amount, success: q.amount > sale + spend };
      stopBranches.push({ p: odds.value, next });
      if (entry.program.coverage?.follow?.tier === t.id) {
        const child = continuation(view, entry.program, t),
          follow = proof.recovery;
        if (
          !child ||
          !follow ||
          follow.tier !== t.id ||
          follow.proof.recovery ||
          Object.keys(follow.proof.intervals ?? {}).length
        )
          return fail("Incomplete recovery evidence");
        const row = compareEvidence(
          child,
          market,
          context,
          item,
          now,
          prices,
          limits,
          budget,
          [follow.proof],
          rules,
        ).economics[0];
        const all = [
          ...inputs,
          ...child.actions![0]!.inputs.map((i) => i.name),
        ];
        if (!row?.stats || !row.tree || !coversInputs(market.conversions, all))
          return fail("Incomplete recovery evidence");
        if (row.stats.end - row.stats.spend > q.amount) {
          next = row.tree;
          recovery = row.id;
        }
      }
      branches.push({ p: odds.value, next });
    }
    const stop = { cost: spend, branches: stopBranches },
      continued = { cost: spend, branches };
    const useRecovery =
      recovery &&
      rules.risk(
        sale,
        [
          { id: "stop", tree: stop },
          { id: "continue", tree: continued },
        ],
        limits,
        budget,
        "",
      ).best === "continue";
    const tree = useRecovery ? continued : stop,
      stats = rules.economics(sale, tree);
    return stats
      ? { id, stats, tree, reason: "", ...(useRecovery ? { recovery } : {}) }
      : fail("Incomplete distribution");
  });
  let decision: Decision = {
    verdict: "Manual Review",
    reason:
      valuation.reason ||
      economics.find((r) => r.reason)?.reason ||
      "No verified profitable upgrade.",
  };
  if (!valuation.reason && sale !== null && economics.every((r) => r.stats)) {
    const ranking = rules.risk(sale, economics, limits, budget, "");
    for (const r of economics)
      r.reason = ranking.rows.find((x) => x.id === r.id)?.reason ?? "";
    const best = economics.find((r) => r.id === ranking.best);
    if (
      best?.stats &&
      budget !== null &&
      best.stats.max <= Math.min(limits.investment, budget) &&
      best.stats.loss <= limits.loss &&
      best.stats.profit >= limits.profit &&
      best.stats.profit > 0 &&
      best.stats.roi !== null &&
      best.stats.roi >= limits.roi
    )
      decision = {
        verdict: "Craft",
        action: best.id,
        reason:
          "Verified outcomes versus selling · " +
          best.stats.roi +
          "% ROI · " +
          best.stats.loss +
          "% loss risk",
      };
    else if (sale >= limits.trade)
      decision = {
        verdict: "Sell",
        reason: "Supported sale meets your trade minimum.",
      };
  }
  if (
    proofs.some((p) =>
      Object.values(p.intervals ?? {}).some((r) => r.low !== r.high),
    )
  )
    decision = {
      verdict: "Manual Review",
      reason: "Variable outcome bounds require review.",
    };
  return { valuation, economics, decision };
}

export function observedOutcomes(
  item: Equipment,
  view: View,
  market: MarketEvidence,
  context: string,
  now: number,
  valuation = equipmentValue,
): OutcomeEvidence[] {
  const i = view.input;
  if (!i || !market.ledger) return [];
  const currencyId = market.ledger.account;
  return reviewedPaths(view).map(({ program, pool, coverage }) => {
    const values: Record<string, Money> = Object.create(null) as Record<
      string,
      Money
    >;
    const intervals: NonNullable<OutcomeEvidence["intervals"]> = {};
    let recovery: OutcomeEvidence["recovery"];
    let at = now;
    for (const tier of pool.rows) {
      const key = stateKey(item, view, { tier, rarity: program.to });
      const range = stateKey(item, view, { tier, rarity: program.to }, true);
      const band =
        range &&
        resolveValue({ context, currencyId, state: range }, now, [
          () => market.bounds?.filter((r) => r.kind === "range") ?? [],
        ]);
      if (band && !key) {
        intervals[tier.id] = band;
        at = Math.min(at, band.at);
        // The lower endpoint bounds worst-case returns. A range never becomes a sale.
        values[tier.id] = { currencyId, amount: band.low };
        continue;
      }
      if (!key) continue;
      const observed = valuation(
        {
          ...market,
          items: (market.sales ?? []).filter(
            (s) => s.state === key && s.type === "Sale",
          ),
        },
        now,
      );
      if (observed.reason || observed.amount === null || observed.at === null)
        continue;
      const child = continuation(view, program, tier);
      if (child) {
        const proof = observedOutcomes(
          item,
          child,
          market,
          context,
          now,
          valuation,
        )[0];
        if (proof) {
          recovery = { tier: tier.id, proof };
          at = Math.min(at, proof.at);
        }
      }
      at = Math.min(at, observed.at);
      values[tier.id] = { currencyId, amount: observed.amount };
    }
    return {
      actionId: program.id,
      item: item.itemText,
      context,
      at,
      values,
      intervals,
      ...(recovery ? { recovery } : {}),
      model: {
        base: i.base,
        category: i.category,
        level: i.level,
        league: i.league,
        patch: i.patch,
        revision: pool.revision,
        action: pool.action,
        variant: pool.variant,
        complete: true,
        selection: "flat",
        ...coverage,
      },
    };
  });
}
