import { legacyUnits, historicalAccount } from "./currencyDefaults";
import { inspectEquipment } from "./equipmentInspection";
import {
  compareEvidence,
  observedOutcomes,
  type OutcomeEvidence,
  type policies,
} from "./economics";
import { currencyService } from "./currencyService";
import { fresh } from "./conversion";
import { selection } from "./release";
import type { MarketEvidence } from "./marketEvidence";
import type { MarketQuote } from "./consensus";
import type { InspectionResult } from "./equipmentInspection";
import type { Comparison } from "./comparables";
import { PriceDisplay, type SmallUnit } from "./priceDisplay";
import { sameScope } from "./gameContext";
import type { ActiveKnowledge } from "./knowledge";
import { assessMarket, chaosConversion } from "./evaluation";
import { matchRecipes } from "./recipes";
import { techniques } from "./techniques";
import { limits, type Profiles } from "./financial";
import {
  sessionRates as getSessionRates,
  makeSnapshot,
  compatible,
  balance,
  same,
  stage,
  type Session,
} from "./sessions";
import { startTree, expand } from "./simulation";
import { selectionId } from "./actionPrograms";
import { rankNext } from "./nextCraft";

export type PricingEvidence = Omit<MarketEvidence, "quotes"> & {
  revision?: string | undefined;
  manifest?: string;
  quotes: MarketQuote[];
  exchangeSource?: string | undefined;
};
export type PricingRequest = {
  outcomes?: OutcomeEvidence[];
  policies?: typeof policies;
  market: PricingEvidence;
  now: number;
  scanId: number;
  profiles: Profiles;
  source: "game" | "paste";
  session: Session | null;
  newScan: boolean;
  comparison?: Comparison | undefined;
  signals?: string[];
  small?: SmallUnit | undefined;
  pinnedMatches?: boolean;
};

export function classifyRates(
  data: PricingEvidence,
  active: ActiveKnowledge,
  now: number,
) {
  const prices = { ...data.costs };
  for (const name of active.blocked) delete prices[name];
  if (data.ledger) {
    const reliable: typeof prices = {},
      indicative: typeof prices = {},
      staleCosts: string[] = [];
    for (const [name, q] of Object.entries(data.conversions ?? {})) {
      if (
        q.amount === null ||
        active.blocked.has(name) ||
        q.route.some((id) => active.retired.has(id))
      )
        continue;
      if (q.trusted && (q.route.length === 1 || fresh(q.at, now)))
        reliable[name] = q.amount;
      else {
        indicative[name] = q.amount;
        staleCosts.push(name);
      }
    }
    return {
      reliable,
      indicative,
      staleCosts,
      conversions: data.conversions ?? {},
      sessionRates: reliable,
      stale: false,
    };
  }
  const uncertain = new Set(
    data.quotes
      .filter((q) => q.confidence === "Thin" || q.confidence === "Conflict")
      .map((q) => q.name),
  );
  const uncertainDiv =
    uncertain.has(legacyUnits.Div) && data.exchangeSource === "GGG";
  const selected = new Set<string>();
  for (const r of data.rates) {
    if (selected.has(r.name)) continue;
    selected.add(r.name);
    if (
      (r.source === "GGG" && uncertain.has(r.name)) ||
      (uncertainDiv && r.currency === "Div")
    )
      delete prices[r.name];
  }
  const stale =
    !!data.feed &&
    (data.feed.failed || now >= data.feed.staleAt || data.feed.legacy);
  const staleCosts = data.rates
    .filter((r) => Object.hasOwn(prices, r.name))
    .filter(
      (r, i, rows) =>
        rows.findIndex((other) => other.name === r.name) === i &&
        PriceDisplay.isStale(r, data.feed, now),
    )
    .map((r) => r.name);
  const classified = getSessionRates(prices, data.quotes);

  const sessionRates = classified.rates;
  const indicative = classified.indicative;
  for (const name of selected)
    if (prices[name] == null && data.costs[name] != null) {
      delete sessionRates[name];
      indicative[name] = data.costs[name];
    }

  for (const name of active.blocked) {
    delete sessionRates[name];
    delete indicative[name];
  }
  return {
    conversions: {},
    reliable: prices,
    staleCosts,
    stale,
    sessionRates,
    indicative,
  };
}

function reconcile(
  session: Session | null,
  candidate: ReturnType<typeof makeSnapshot>,
  context: InspectionResult["context"],
  newScan: boolean,
) {
  if (!session || session.closed) return session;
  if (newScan) {
    // A session opened before family support can resume on the identical item.
    // Keep every historical snapshot and require the same installation and source.
    const old = session.current.context;
    if (
      old?.error &&
      !old.revision &&
      !context.error &&
      context.revision &&
      !session.pending &&
      !session.routePin &&
      old.build === context.build &&
      old.version === context.version &&
      sameScope(old, context) &&
      same({ ...session.current, context }, candidate)
    ) {
      return {
        ...session,
        current: { ...candidate, at: session.current.at },
        revision: session.revision + 1,
      };
    }
    return stage(session, candidate);
  }
  if (context.error) return session;
  const prior = session.pending ?? session.current;
  if (
    prior.context?.key !== context.key ||
    !same(prior, candidate) ||
    !compatible(prior, candidate)
  )
    return session;
  const refreshed = { ...candidate, at: prior.at };
  return session.pending
    ? { ...session, pending: refreshed }
    : { ...session, current: refreshed };
}

export function priceInspection(
  inspection: InspectionResult,
  request: PricingRequest,
) {
  const saved = request.session;
  const sameBase =
    saved &&
    !saved.closed &&
    saved.initial.source === request.source &&
    saved.initial.item.level === inspection.scan.level &&
    saved.initial.item.category === inspection.scan.category &&
    saved.initial.item.base === inspection.scan.base;
  const personal = sameBase ? saved.target : null;
  if (personal)
    inspection = inspectEquipment(inspection.scan, {
      active: inspection.active,
      game: inspection.game,
      scope: inspection.scope,
      personal,
    });
  const {
    active,
    scan,
    item: { pool: rollView },
    game,
    scope,
    guidance: currentGuide,
    context,
    modifierConflict,
    missingEvidence,
    explanation: scanDetails,
  } = inspection;
  const { now, profiles, source, scanId: inspectionId, newScan } = request;
  let session = request.session;
  const policy = limits(profiles);
  const ledger = request.market.ledger;
  const wrongMarket =
    !!(
      ledger?.provider?.expiresAt !== undefined &&
      ledger.provider.expiresAt <= now &&
      [
        ...Object.values(request.market.conversions ?? {}),
        ...request.market.items.flatMap((r) =>
          r.conversion ? [r.conversion] : [],
        ),
        ...(request.market.sales ?? []).flatMap((r) =>
          r.conversion ? [r.conversion] : [],
        ),
      ].some(
        (q) =>
          q.trusted &&
          q.route.some(
            (id, i) =>
              i > 0 &&
              !ledger.manual.some(
                (m) =>
                  (m.from === id && m.to === q.route[i - 1]) ||
                  (m.to === id && m.from === q.route[i - 1]),
              ),
          ),
      )
    ) ||
    !!(
      ledger &&
      (ledger.league !== scope.league ||
        ledger.patch !== scope.patch ||
        ledger.account !== (scope.accounting || ledger.names[legacyUnits.Ex]))
    ) ||
    ((selection.sequence > 0 || request.market.manifest !== undefined) &&
      request.market.manifest !== selection.id) ||
    ((selection.sequence > 0 || request.market.revision !== undefined) &&
      request.market.revision !== active.pool.revision) ||
    !sameScope(request.market.scope, scope) ||
    historicalAccount(request.market.scope) !== historicalAccount(scope) ||
    (!request.market.ledger && request.market.scope.unit !== "Ex");
  const data: PricingEvidence = wrongMarket
    ? {
        scope: request.market.scope,
        compatible: false,
        rates: [],
        quotes: [],
        items: [],
        feed: null,
        values: {},
        exchange: null,
        costs: {},
      }
    : {
        ...request.market,
        costs: Object.fromEntries(
          Object.entries(request.market.costs).map(([name, value]) => [
            active.resources.get(name)?.name ?? name,
            value,
          ]),
        ),
        quotes: request.market.quotes.filter(
          (q) => !active.retired.has(q.id) && !active.blocked.has(q.name),
        ),
        rates: request.market.rates
          .map((r) => ({
            ...r,
            name: active.resources.get(r.name)?.name ?? r.name,
          }))
          .filter((r) => !active.blocked.has(r.name)),
      };
  for (const name of active.blocked) delete data.costs[name];
  const rates = classifyRates(data, active, now);
  const { reliable: prices, staleCosts, stale } = rates;
  let missingLimits = false;
  if (scope.accounting || profiles.units?.[profiles.active] || data.ledger) {
    const fx = data.ledger && currencyService(data.ledger);
    for (const key of ["trade", "investment", "profit"] as const) {
      const source =
        profiles.units?.[profiles.active]?.[key] ??
        (scope.accounting
          ? legacyUnits.reference
          : (data.ledger?.names[legacyUnits.Ex] ?? ""));
      const q = fx?.quote(policy[key], source, data.ledger?.account ?? "", now);
      if (!q?.trusted || q.amount === null) {
        missingLimits = true;
        break;
      }
      policy[key] = q.amount;
    }
    if (missingLimits) {
      policy.investment = 0;
      policy.trade = Number.MAX_VALUE;
      policy.profit = Number.MAX_VALUE;
    }
  }
  const current = () =>
    makeSnapshot(
      scan,
      currentGuide,
      scope,
      policy,
      value,
      data.values["As-is"] ??
        data.items.find((r) => r.type === "Sale")?.converted ??
        null,
      source,
      prices,
      stale,
      staleCosts,
      context,
      now,
    );
  const display = PriceDisplay.from(data, request.small);
  const value = assessMarket(data, currentGuide, policy, now, display, game);
  if (session && !session.closed && compatible(session.current, current())) {
    const budget = balance(session);
    if (budget.remaining === null)
      value.decision = {
        verdict: "Manual Review",
        reason: "Resolve unknown spending before continuing.",
      };
    else
      value.decision = assessMarket(
        data,
        currentGuide,
        {
          ...policy,
          investment: Math.max(
            0,
            Math.min(policy.investment - budget.spent, budget.remaining),
          ),
        },
        now,
        undefined,
        game,
      ).decision;
  }
  if (
    missingLimits ||
    context.error ||
    missingEvidence ||
    modifierConflict ||
    ["Vendor", "Craft"].includes(value.decision.verdict)
  ) {
    value.decision = {
      verdict: "Manual Review",
      reason: missingLimits
        ? "Missing trusted accounting rate for risk limits."
        : (context.error ??
          (missingEvidence
            ? "Unresolved explicit modifier. Manual Review."
            : modifierConflict
              ? "Resolve conflicting modifier evidence before acting."
              : "Crafting outcomes are unverified for this scope.")),
    };
  }
  const advice =
    !context.error && !wrongMarket && !missingEvidence && !modifierConflict
      ? techniques(scan, rollView, {
          costs: prices,
          quotes: data.ledger ? [] : data.quotes,
          ...(data.conversions ? { conversions: data.conversions } : {}),
          display: display.rates,
          stale,
          staleCosts,
        })
      : undefined;
  if (advice)
    advice.rows = advice.rows.filter((row) =>
      row.inputs.every(
        (input) =>
          !active.retired.has(input.id) && !active.blocked.has(input.name),
      ),
    );

  const paid = session && !session.closed ? balance(session) : null;
  const remaining = paid
    ? paid.remaining === null || paid.estimated
      ? null
      : Math.min(paid.remaining, policy.investment - paid.spent)
    : policy.investment;
  const outcomes =
    request.outcomes ??
    observedOutcomes(
      scan,
      rollView,
      data,
      context.key,
      now,
      request.policies?.valuation,
    );
  const { valuation, economics, decision } = compareEvidence(
    rollView,
    data,
    context.key,
    scan.itemText,
    now,
    prices,
    policy,
    remaining,
    outcomes,
    request.policies,
  );
  const sell =
    data.items.find((r) => r.type === "As-is") ??
    (!valuation.reason ? data.items.find((r) => r.type === "Sale") : undefined);
  const checked = data.items.find((r) => r.type === "Checked");
  const conflict =
    sell &&
    checked &&
    checked.at >= sell.at &&
    (checked.converted === null || checked.converted !== sell.converted);
  if (
    !context.error &&
    !wrongMarket &&
    !missingLimits &&
    !missingEvidence &&
    !modifierConflict &&
    !currentGuide.unresolved
  ) {
    if (outcomes.length) {
      value.decision =
        session &&
        !session.closed &&
        (!compatible(session.current, current()) ||
          session.routePin ||
          session.pending ||
          remaining === null)
          ? {
              verdict: "Manual Review",
              reason:
                "Review the active session and pinned route before spending.",
            }
          : decision;
    } else if (
      valuation.reason === "Conflicting sale evidence" ||
      valuation.reason === "Unreliable sale conversion"
    ) {
      if (value.decision.verdict !== "Manual Review" || !conflict)
        value.decision = decision;
    } else if (!valuation.reason && valuation.source === "Sale")
      value.decision = decision;
    if (
      valuation.source === "Sale" &&
      valuation.at !== null &&
      !valuation.reason &&
      valuation.amount !== null
    ) {
      value.estimate = {
        price: valuation.amount,
        currency: valuation.currencyId,
        at: valuation.at,
      };
      value.staleAt = valuation.at + 3600000;
    }
  }
  if (
    rollView.goals.reason ||
    (rollView.goals.personal &&
      value.decision.verdict === "Craft" &&
      !rollView.goals.preferred.some((r) => r.id === value.decision.action))
  )
    value.decision = {
      verdict: "Manual Review",
      reason:
        rollView.goals.reason ||
        "Verified path does not support the personal target.",
    };
  let candidate = current();
  session = reconcile(session, candidate, context, newScan);
  const tracking =
    !!session && !session.closed && compatible(session.current, candidate);
  const blockedRoute =
    sameBase && saved.routePin && !tracking
      ? "Pinned route unavailable in this context. Review the session before spending."
      : "";
  if (blockedRoute)
    value.decision = { verdict: "Manual Review", reason: blockedRoute };
  if (
    tracking &&
    session?.pending &&
    compatible(session.current, session.pending)
  )
    value.decision = {
      verdict: "Manual Review",
      reason: "Review the latest session change before spending.",
    };

  const seen = new Set<string>();
  const observations = data.items
    .filter((r) => !seen.has(r.type) && seen.add(r.type))
    .map((r) => [
      r.type,
      r.original,
      r.currency,
      r.converted,
      new Date(r.at).toISOString(),
    ]);
  let report =
    scanDetails +
    "\n" +
    JSON.stringify({
      valuation,
      economics: economics.map(({ id, stats, reason }) => ({
        id,
        stats,
        reason,
      })),
      verdict: value.decision,
      profile: profiles.active,
      limits: policy,
      accounting: data.ledger?.account ?? historicalAccount(scope),
      market: scope,
      game,
      compatible: data.compatible,
      observations,
      bodyCost: data.costs["Essence of the Body"],
      greaterBodyCost: data.costs["Greater Essence of the Body"],
      divineEx: data.exchange,
      pinnedMatches: request.pinnedMatches,
    });
  const budget = tracking && session ? balance(session) : null;
  const comparison = data.compatible ? request.comparison : undefined;
  const chaos =
    !data.ledger && sell?.currency === "Chaos"
      ? chaosConversion(data, now)
      : null;
  value.next = {
    routePin: sameBase ? (saved.routePin ?? null) : null,
    comparison,
    saleUncertain: sell?.conversion
      ? !sell.conversion.trusted
      : !!chaos?.reason ||
        (!!sell &&
          sell.currency === "Div" &&
          (stale ||
            staleCosts.includes(legacyUnits.Div) ||
            !prices[legacyUnits.Div])),
    scanId: inspectionId,
    trade: policy.trade,
    budget:
      budget?.remaining === null
        ? null
        : Math.min(
            Math.max(0, policy.investment - (budget?.spent ?? 0)),
            Math.max(0, budget?.remaining ?? policy.investment),
          ),
    sale:
      data.compatible && sell && sell.at <= now && now - sell.at < 3600000
        ? sell.converted
        : null,
    signals: rollView.input && !rollView.preview ? (request.signals ?? []) : [],
    block:
      blockedRoute ||
      rollView.goals.reason ||
      (missingEvidence
        ? "Unresolved explicit modifier."
        : modifierConflict
          ? "Conflicting modifier evidence."
          : tracking && session?.pending
            ? "Reconcile the pending session change first."
            : conflict
              ? "Recheck conflicting sale estimates."
              : value.decision.verdict === "Sell" ||
                  value.decision.verdict === "Vendor"
                ? "Stop · " + value.decision.verdict
                : ""),
  };
  report +=
    "\n" +
    JSON.stringify({
      session: session?.id,
      revision: session?.revision,
      pending: !!session?.pending,
      budget,
    });
  if (blockedRoute || (tracking && session?.pending))
    candidate = { ...candidate, decision: value.decision };
  if (
    missingLimits ||
    context.error ||
    wrongMarket ||
    missingEvidence ||
    modifierConflict ||
    outcomes.length ||
    valuation.reason === "Conflicting sale evidence" ||
    valuation.reason === "Unreliable sale conversion"
  )
    delete value.next;
  const expiry = Math.min(
    value.staleAt ?? Infinity,
    ledger?.provider?.expiresAt && ledger.provider.expiresAt > now
      ? ledger.provider.expiresAt
      : Infinity,
    ...(data.sales ?? []).flatMap((s) =>
      s.conversion?.trusted &&
      s.conversion.route.length > 1 &&
      fresh(s.conversion.at, now)
        ? [s.conversion.at + 3600000]
        : [],
    ),
    ...outcomes.filter((p) => fresh(p.at, now)).map((p) => p.at + 3600000),
    ...Object.values(data.conversions ?? {})
      .filter((q) => q.trusted && q.route.length > 1 && q.at + 3600000 > now)
      .map((q) => q.at + 3600000),
    chaos?.expiry ?? Infinity,
    ...[
      comparison?.current,
      comparison?.nearby,
      comparison?.previous
        ? { oldest: comparison.previous.oldest + 86400000 }
        : null,
      ...Object.values(comparison?.added ?? {}),
    ].map((b) => (b ? b.oldest + 86400000 : Infinity)),
    sell && value.next?.sale != null ? sell.at + 3600000 : Infinity,
  );

  const matches = matchRecipes(rollView, advice);
  const ranked =
    advice && value.next ? rankNext(rollView, advice, value.next) : undefined;
  const rankings =
    ranked?.options.map((o) => ({
      key: o.key,
      reason: o.reason,
      risk: o.row.risk ?? [],
      warning: o.warning ?? "",
    })) ?? [];
  const goal = rollView.goals.targets[0]?.group;
  const actionId = ranked?.first?.row.actionId;
  const selected = actionId && active.actions.find((a) => a.id === actionId);
  function projected() {
    if (!selected || !goal || selected.change || selected.rescan) return null;
    const config = {
      view: rollView,
      prices,
      goal,
      floor: 0,
      limit: 100,
      uncertain: staleCosts,
    };
    const page = expand(config, startTree(config), selectionId(selected));
    if (!page.action) return null;
    return {
      actionId: selected.id,
      cost: page.action.cost,
      reason: page.reason,
      branches: page.branches.map((b) => [
        b.result,
        b.state.mass,
        b.state.stop,
        b.state.rarity,
      ]),
    };
  }
  const workflow = {
    rankings,
    first: ranked?.first?.key ?? null,
    stop: ranked?.stop ?? "",
    simulation: projected(),
    decision: value.decision,
    valuation,
    recoveries: economics.flatMap((e) =>
      "recovery" in e && e.recovery
        ? [{ first: e.id, follow: e.recovery }]
        : [],
    ),
    intervals: outcomes.flatMap((p) =>
      Object.entries(p.intervals ?? {}).map(([tier, range]) => ({
        action: p.actionId,
        tier,
        range,
      })),
    ),
    economics: economics.map(({ id, stats, reason }) => ({
      id,
      stats,
      reason,
    })),
  };

  return {
    workflow,
    valuation,
    economics,
    candidate,
    session,
    rates,
    advice,
    value,
    report,
    expiry,
    budget,
    display: display.rates,
    matches,
    inspected: inspection.item,
    view: rollView,
  };
}
export type PricedInspection = ReturnType<typeof priceInspection>;
export function compareRoutes(
  result: PricedInspection,
  released: boolean[] = [],
) {
  return result.advice && result.value.next
    ? rankNext(result.view, result.advice, result.value.next, released)
    : undefined;
}
