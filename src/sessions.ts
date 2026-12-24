import { historicalAccount, legacyUnits } from "./currencyDefaults";
import { currencyService, type Ledger } from "./currencyService";
import { exchangeAmount } from "./conversion";
import type { Equipment } from "./crafting";
import type { Limits } from "./financial";
import type { Assessment } from "./evaluation";
import type { Scope } from "./prices";
import { resourceNames } from "./resources";
import { materials } from "./prices";
export const currencies = [
  ...new Set([
    ...materials,
    "Exalted Orb",
    ...resourceNames.values(),
    "Other / unknown",
  ]),
].sort();
export function sessionTotal(
  names: string[],
  quantity: number,
  costs: Snapshot["costs"],
  additionalQuantities: number[] = [],
) {
  let total = 0;
  for (const [i, n] of names.entries()) {
    const price = costs[n];
    if (!price || price <= 0 || !Number.isFinite(price)) return null;
    const amount = exchangeAmount(
      i === 0 ? quantity : (additionalQuantities[i - 1] ?? 1),
      price,
    );
    if (amount === null || !Number.isFinite(total + amount)) return null;
    total += amount;
  }
  return total;
}
import { compareStep, type Guidance } from "./strategies";

export function makeSnapshot(
  item: Equipment,
  guide: Guidance,
  scope: Scope,
  policy: Limits,
  result: Assessment,
  value: number | null,
  source: "paste" | "game" = "game",
  costs: Record<string, number | null> = {},
  stale = false,
  staleCosts: string[] = [],
  context?: import("./gameContext").GameContext,
  now = Date.now(),
) {
  return {
    item,
    guide,
    source,
    costs,
    stale,
    staleCosts,
    scope,
    policy,
    decision: result.decision,
    estimate: result.estimate,
    value,
    ...(context ? { context } : {}),
    engine: 1,
    at: now,
  };
}
export type Snapshot = ReturnType<typeof makeSnapshot>;
export const echoName = "Omen of Abyssal Echoes";
export function revealSide(s: Session) {
  const after = s.pending;
  if (!after || !compatible(s.current, after)) return null;
  const before = s.current.item;
  if (before.name !== after.item.name || before.rarity !== after.item.rarity)
    return null;
  const hidden = before.mods.filter((m) =>
    /^Desecrated (Prefix|Suffix)$/i.test(m.text),
  );
  if (hidden.length !== 1) return null;
  const side = /prefix/i.test(hidden[0]!.text) ? "Prefix" : "Suffix";
  const remaining = [...after.item.mods];
  for (const m of before.mods) {
    if (m === hidden[0]) continue;
    const i = remaining.findIndex(
      (r) => r.type === m.type && r.text === m.text,
    );
    if (i < 0) return null;
    remaining.splice(i, 1);
  }
  return new Set(remaining.map((m) => m.instance)).size === 1 &&
    remaining.every(
      (m) =>
        m.type === side &&
        m.evidence?.startsWith("{ Desecrated " + side + " Modifier") &&
        !/^Desecrated (Prefix|Suffix)$/i.test(m.text),
    )
    ? side
    : null;
}
export type Command =
  | { op: "route"; pin: string | null }
  | { op: "target"; target: { group: string; label: string } | null }
  | { op: "edit"; step: number; action: StepAction }
  | {
      op: "reveal";
      estimated?: boolean | undefined;
      echo: boolean;
      cost: number | null;
    }
  | { op: "ignore" }
  | { op: "reset" }
  | { op: "stop"; reason: string }
  | { op: "correct"; step: number; cost: number }
  | {
      op: "confirm";
      currency: string;
      additional?: string[] | undefined;
      additionalQuantities?: number[] | undefined;
      quantity: number;
      cost: number | null;
      explicit?: boolean;
      estimated?: boolean | undefined;
    }
  | { op: "gap"; reason: string; cost: number | null };
type StepAction = Extract<Command, { op: "confirm" | "gap" | "reveal" }>;
type EventRow = {
  payment?: import("./currencyService").Money;
  currencyIds?: string[];
  estimated?: boolean;
  revisionOfStep?: Pick<
    EventRow,
    | "currency"
    | "quantity"
    | "additional"
    | "additionalQuantities"
    | "outcome"
    | "reason"
    | "deviation"
    | "kind"
  >;
  id: string;
  step: number;
  at: number;
  kind: "attempt" | "gap" | "correction" | "stop";
  before: Snapshot;
  after: Snapshot | null;
  quantity: number | null;
  currency: string | null;
  additional?: string[];
  additionalQuantities?: number[];
  cost: number | null;
  outcome: string;
  reason: string | null;
  corrects: number | null;
  deviation: boolean;
};
export type Session = {
  routePin?: string | null;
  target?: { group: string; label: string } | null;
  version: 1;
  id: string;
  revision: number;
  started: number;
  initial: Snapshot;
  current: Snapshot;
  pending: Snapshot | null;
  events: EventRow[];
  closed: string | null;
};
export function start(initial: Snapshot): Session {
  return {
    version: 1,
    id: crypto.randomUUID(),
    revision: 1,
    started: Date.now(),
    initial,
    current: initial,
    pending: null,
    events: [],
    closed: null,
  };
}
export function same(a: Snapshot, b: Snapshot) {
  const key = ({ item, scope, source, context }: Snapshot) => [
    context?.key,
    source,
    item.identityName ?? item.name,
    item.category,
    item.base,
    item.level,
    item.rarity,
    item.properties,
    item.restrictions,
    item.mods.map((m) => [m.text, m.type]).sort(),
    historicalAccount(scope),
    scope.league,
    scope.patch,
    item.league,
    item.patch,
  ];
  return JSON.stringify(key(a)) === JSON.stringify(key(b));
}
export function compatible(
  a: Snapshot,
  b: Pick<Snapshot, "scope" | "source" | "item" | "context">,
) {
  return (
    a.context?.key === b.context?.key &&
    a.source === b.source &&
    !!a.item.base &&
    a.item.base === b.item.base &&
    a.item.category === b.item.category &&
    a.item.level === b.item.level &&
    a.scope.league === b.scope.league &&
    historicalAccount(a.scope) === historicalAccount(b.scope) &&
    a.scope.patch === b.scope.patch &&
    a.item.league === b.item.league &&
    a.item.patch === b.item.patch
  );
}
export function stage(s: Session, after: Snapshot): Session {
  if (
    s.closed ||
    s.pending ||
    !compatible(s.current, after) ||
    same(s.current, after)
  )
    return s;
  return { ...s, pending: after, revision: s.revision + 1 };
}
export function suggest(s: Session, key?: string) {
  const before = s.current,
    after = s.pending;
  if (!after || !compatible(before, after)) return null;
  if (
    key &&
    (before.context?.key !== key ||
      after.context?.key !== key ||
      before.context.error ||
      after.context.error)
  )
    return null;
  const outcome = compareStep(before.guide, after.guide);
  if (outcome === "unknown" || outcome === "unchanged" || !before.guide.next)
    return null;
  if (before.decision.action) return null;
  return { currency: before.guide.next.name, outcome };
}
export function sessionRates(
  costs: Snapshot["costs"],
  quotes: Pick<
    import("./consensus").MarketQuote,
    "id" | "name" | "confidence" | "price"
  >[],
) {
  const rates = { ...costs },
    indicative: Snapshot["costs"] = {};
  for (const q of quotes) {
    const name = resourceNames.get(q.id) ?? q.name;
    if (!q.price || !currencies.includes(name) || rates[name] != null) continue;
    if (q.confidence === "Conflict" || q.confidence === "Thin") {
      delete rates[name];
      indicative[name] = q.price;
    } else rates[name] = q.price;
  }
  return { rates, indicative };
}
export { paymentTotal, combinedTotal } from "./currencyService";
export type StepRate = {
  price: number;
  at: number;
  expires: number;
  source: string;
};
export type StepRates = Record<string, StepRate>;
export function paymentRates(
  s: Session | null,
  l: Ledger | null,
  now: number,
): StepRates {
  const rates: StepRates = Object.create(null) as StepRates;
  if (
    !s?.pending ||
    !l ||
    s.closed ||
    s.initial.scope.league !== l.league ||
    s.initial.scope.patch !== l.patch
  )
    return rates;
  const account = s.initial.scope.accounting ?? legacyUnits.reference;
  if (l.account !== account) return rates;
  const fx = currencyService(l);
  const direct = currencyService({ ...l, manual: [], maxHops: 1 });
  for (const id of new Set(Object.values(l.names))) {
    if (id === account) {
      rates[id] = {
        price: 1,
        source: "Session currency",
        at: 0,
        expires: Number.MAX_SAFE_INTEGER,
      };
      continue;
    }
    let q = direct.quote(1, id, account, now);
    const observed = q.amount !== null;
    if (!observed) q = fx.quote(1, id, account, now);
    if (
      q.amount === null ||
      q.amount <= 0 ||
      q.at > now ||
      (!observed && !q.trusted)
    )
      continue;
    const expires = q.at + (observed ? 24 : 1) * 3600000;
    if (now >= expires) continue;
    rates[id] = {
      price: q.amount,
      at: q.at,
      expires,
      source: observed
        ? q.trusted
          ? "Exchange"
          : "Indicative exchange"
        : "Converted rate",
    };
  }
  return rates;
}
export function finalModifiers(s: Session) {
  const lines = (item: Equipment) =>
    item.mods.map((m) => m.text.replace(/\([-+.\d–—% ]+\)/g, ""));
  let mods = lines(s.initial.item).map((text) => ({ text, step: 0 }));
  for (const event of s.events) {
    if (!event.after) continue;
    const prior = mods.slice();
    mods = lines(event.after.item).map((text) => {
      const i = prior.findIndex((m) => m.text === text);
      return i < 0 ? { text, step: event.step } : prior.splice(i, 1)[0]!;
    });
  }
  return mods;
}
export function stepChanges(e: EventRow) {
  if (!e.after) return [];
  const old = e.before.item.mods.map((m) => m.text);
  const changes: string[] = [];
  for (const m of e.after.item.mods) {
    const i = old.indexOf(m.text);
    if (i < 0) changes.push(m.text);
    else old.splice(i, 1);
  }
  return [...old.map((t) => "Lost " + t), ...changes].map((t) =>
    t.replace(/\([-+.\d–—% ]+\)/g, ""),
  );
}
export function effectiveSteps(s: Session) {
  const rows = new Map<number, EventRow>();
  for (const e of s.events) {
    if (e.kind !== "correction") {
      rows.set(e.step, e);
      continue;
    }
    const original = e.corrects && rows.get(e.corrects);
    if (original)
      rows.set(original.step, {
        ...original,
        ...e.revisionOfStep,
        estimated: e.estimated === true,
        cost: e.cost,
      });
  }
  return [...rows.values()];
}
export function recordedCosts(s: Session) {
  const costs = new Map<number, number | null>();
  for (const e of s.events) {
    if (e.kind === "attempt" || e.kind === "gap") costs.set(e.step, e.cost);
    if (e.kind === "correction" && e.corrects !== null)
      costs.set(e.corrects, e.cost);
  }
  return costs;
}
export function balance(s: Session) {
  const costs = recordedCosts(s);
  let spent = 0,
    unknown = false;
  for (const n of costs.values()) {
    if (n === null) unknown = true;
    else spent += n;
  }
  spent = Number(spent.toPrecision(14));
  return {
    spent,
    ...(effectiveSteps(s).some((e) => e.estimated)
      ? { estimated: true as const }
      : {}),
    remaining: unknown
      ? null
      : Number((s.initial.policy.investment - spent).toPrecision(14)),
  };
}
const validCost = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1e12;
const reason = (v: unknown) =>
  typeof v === "string" && v.trim() && v.length <= 240 && !v.includes("\0");
export const resetReason = "Session archived after reset";
export function apply(
  s: Session,
  cmd: Command,
  key?: string,
  resources?: ReadonlyMap<string, import("./identities").CurrencyRef>,
): Session {
  const known = (name: string) =>
    resources ? resources.has(name) : currencies.includes(name);
  if (cmd.op === "route") {
    if (
      s.closed ||
      s.pending ||
      (cmd.pin !== null &&
        (!cmd.pin || typeof cmd.pin !== "string" || cmd.pin.length > 8192))
    )
      throw Error("Invalid route pin");
    return { ...s, routePin: cmd.pin, revision: s.revision + 1 };
  }
  if (cmd.op === "target") {
    if (
      s.closed ||
      s.pending ||
      (cmd.target !== null &&
        (!cmd.target || !reason(cmd.target.group) || !reason(cmd.target.label)))
    )
      throw Error("Invalid target");
    return {
      ...s,
      revision: s.revision + 1,
      target: cmd.target
        ? { group: cmd.target.group, label: cmd.target.label }
        : null,
    };
  }
  if (cmd.op === "edit") {
    const prior = s.events.find((e) => e.step === cmd.step);
    if (
      !prior?.after ||
      !["attempt", "gap"].includes(prior.kind) ||
      !["confirm", "reveal", "gap"].includes(cmd.action?.op)
    )
      throw Error("Invalid step edit");
    // Validate against the original scan pair using the same rules as recording.
    const review = {
      ...s,
      current: prior.before,
      pending: prior.after,
      events: [],
      closed: null,
    };
    const row = apply(review, cmd.action, undefined, resources).events[0]!;
    const {
      currency,
      quantity,
      additional,
      additionalQuantities,
      outcome,
      reason,
      deviation,
      kind,
    } = row;
    const correction: EventRow = {
      ...row,
      step: s.events.length + 1,
      kind: "correction",
      corrects: prior.step,
      after: null,
      revisionOfStep: {
        currency,
        quantity,
        additional: additional ?? [],
        additionalQuantities: additionalQuantities ?? [],
        outcome,
        reason,
        deviation,
        kind,
      },
    };
    return {
      ...s,
      revision: s.revision + 1,
      events: [...s.events, correction],
    };
  }
  if (s.closed) throw Error("Session closed");
  const next = { ...s, revision: s.revision + 1 };
  const event: EventRow = {
    id: crypto.randomUUID(),
    step: s.events.length + 1,
    at: Date.now(),
    kind: "attempt",
    before: s.current,
    after: null,
    currency: null,
    quantity: null,
    cost: null,
    outcome: "unknown",
    reason: null,
    corrects: null,
    deviation: false,
  };
  if (cmd.op === "reset")
    return apply({ ...s, pending: null }, { op: "stop", reason: resetReason });
  if (cmd.op === "ignore" && s.pending) return { ...next, pending: null };
  if (cmd.op === "stop") {
    if (!reason(cmd.reason) || s.pending)
      throw Error("Resolve the pending item first");
    event.kind = "stop";
    event.reason = cmd.reason.trim();
    next.closed = event.reason;
  } else if (cmd.op === "correct") {
    const prior = s.events.find((e) => e.step === cmd.step);
    if (
      !prior ||
      !["attempt", "gap"].includes(prior.kind) ||
      !validCost(cmd.cost)
    )
      throw Error("Invalid correction");
    event.kind = "correction";
    event.corrects = cmd.step;
    event.cost = cmd.cost;
  } else {
    const after = s.pending;
    if (
      !after ||
      !compatible(s.current, after) ||
      cmd.op === "ignore" ||
      (cmd.cost !== null && !validCost(cmd.cost))
    )
      throw Error("Review item identity and spending");
    event.cost = cmd.cost;
    event.after = after;
    if (
      (cmd.op === "confirm" || (cmd.op === "reveal" && cmd.echo)) &&
      cmd.estimated === true &&
      cmd.cost !== null
    )
      event.estimated = true;
    if (cmd.op === "reveal") {
      const side = revealSide(s);
      if (
        !side ||
        typeof cmd.echo !== "boolean" ||
        (!cmd.echo && cmd.cost !== 0)
      )
        throw Error("Check reveal and spending");
      event.reason = "Reveal desecrated " + side.toLowerCase();
      event.outcome = "revealed";
      if (cmd.echo) {
        event.currency = echoName;
        event.quantity = 1;
      }
    } else if (cmd.op === "gap") {
      if (!reason(cmd.reason)) throw Error("Describe missing steps");
      event.kind = "gap";
      event.reason = cmd.reason.trim();
    } else if (cmd.op === "confirm") {
      const proposal = suggest(s, key);
      if (
        (!proposal && cmd.explicit !== true) ||
        !known(cmd.currency) ||
        (cmd.additional !== undefined &&
          (!Array.isArray(cmd.additional) ||
            cmd.additional.length > 8 ||
            cmd.additional.some((n) => !known(n)) ||
            (cmd.additional.length > 0 && cmd.explicit !== true))) ||
        (cmd.additionalQuantities !== undefined &&
          (!Array.isArray(cmd.additionalQuantities) ||
            cmd.additionalQuantities.length !== cmd.additional?.length ||
            cmd.additionalQuantities.some(
              (q) => !Number.isSafeInteger(q) || q < 1 || q > 100000,
            ))) ||
        !Number.isSafeInteger(cmd.quantity) ||
        cmd.quantity < 1 ||
        cmd.quantity > 100000
      )
        throw Error("Confirm the actual action");
      event.currency = cmd.currency;
      if (cmd.additional?.length) event.additional = [...cmd.additional];
      if (cmd.additionalQuantities?.length)
        event.additionalQuantities = [...cmd.additionalQuantities];
      event.quantity = cmd.quantity;
      event.deviation =
        !!cmd.additional?.length ||
        cmd.currency !== proposal?.currency ||
        cmd.quantity !== 1;
      event.outcome = cmd.additional?.length
        ? "unknown"
        : (proposal?.outcome ?? "unknown");
    } else throw Error("Invalid command");
    next.current = after;
    next.pending = null;
  }
  if (event.cost !== null)
    event.payment = {
      amount: event.cost,
      currencyId: s.initial.scope.accounting || legacyUnits.reference,
    };
  if (resources && event.currency)
    event.currencyIds = [event.currency, ...(event.additional ?? [])].map(
      (n) => resources.get(n)?.id ?? n,
    );
  return { ...next, events: [...s.events, event] };
}

export function validSession(s: unknown): s is Session {
  if (!s || typeof s !== "object") return false;
  const v = s as Partial<Session>;
  const snapshot = (a: Snapshot | undefined | null) =>
    !!a &&
    typeof a.item?.itemText === "string" &&
    !!a.guide?.snapshot &&
    Array.isArray(a.staleCosts) &&
    !!a.costs &&
    Array.isArray(a.item.mods) &&
    !!a.scope &&
    !!a.decision &&
    validCost(a.policy?.investment);
  return (
    v.version === 1 &&
    (v.target == null ||
      (!!reason(v.target.group) && !!reason(v.target.label))) &&
    (v.routePin == null ||
      (typeof v.routePin === "string" &&
        !!v.routePin &&
        v.routePin.length <= 8192)) &&
    typeof v.id === "string" &&
    (v.closed === null || !!reason(v.closed)) &&
    Number.isSafeInteger(v.revision) &&
    snapshot(v.initial) &&
    snapshot(v.current) &&
    (v.pending === null || snapshot(v.pending)) &&
    Array.isArray(v.events) &&
    v.events.every(
      (e: EventRow, i) =>
        e?.step === i + 1 &&
        snapshot(e.before) &&
        (e.after === null || snapshot(e.after)) &&
        (e.cost === null || validCost(e.cost)),
    )
  );
}
export type BenchState = {
  workflow?: import("./pricing").PricedInspection["workflow"];
  resources?: import("./identities").CurrencyRef[];
  recipes?: import("./recipes").Entry[];
  unavailable?: string[];
  contextKey?: string;
  rateScope?: Snapshot["scope"];
  conversions?: Record<string, import("./currencyService").Conversion>;
  rateWarnings?: string[];
  indicative?: Snapshot["costs"];
  next?: Assessment["next"];
  advice?: import("./techniques").Advice;
  rollView?: import("./actionPools").View;
  gameVersion?: string;
  session: Session | null;
  latest: Snapshot | null;
  costs: Record<string, number | null>;
  token: number;
  report: string;
  stale: boolean;
};
export type Operation = Command | { op: "start" } | { op: "review" };
export const activeKey = "workbench:1";
export function sessionRows(state: Session) {
  const rows = [{ kind: "craft" as const, id: activeKey, state }];
  if (state.closed) rows.push({ kind: "craft", id: state.id, state });
  return rows;
}
export function estimatedSpend(s: Session, rates: Snapshot["costs"]) {
  const paid = recordedCosts(s);
  let total = 0;
  for (const e of effectiveSteps(s)) {
    if (!paid.has(e.step)) continue;
    const amount =
      paid.get(e.step) ??
      (e.currency
        ? sessionTotal(
            [e.currency, ...(e.additional ?? [])],
            e.quantity ?? 1,
            rates,
            e.additionalQuantities,
          )
        : null);
    if (amount === null) return null;
    total += amount;
  }
  return total;
}
