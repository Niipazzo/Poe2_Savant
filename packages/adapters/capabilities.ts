import { validateContainers } from "../../src/identities";
import { z } from "zod";
import { currencyService } from "../../src/currencyService";
import { compileAction } from "../../src/actionPrograms";

const id = z.string().trim().min(1).max(512);
const time = z.int().nonnegative();
const pos = z.number().positive();
const scope = z.strictObject({
  league: id,
  patch: id,
  manifest: id,
  revision: id,
});
const pair = z.tuple([id, id, pos, pos]);
const snapshot = scope.extend({
  source: id,
  at: time,
  expiresAt: time,
  pairs: z.array(pair),
});
export type Scope = {
  league: string;
  patch: string;
  manifest: string;
  revision: string;
};
export type Snapshot = Scope & {
  source: string;
  at: number;
  expiresAt: number;
  pairs: [string, string, number, number][];
};
export type Quote = {
  amount: number | null;
  route: string[];
  at: number;
  confidence: string;
  trusted: boolean;
  reason: string;
  source: string;
  currencyId: string;
  liquidity: number | null;
};
export type QuoteInput = {
  scope: Scope;
  units: string[];
  amount: number;
  from: string;
  to: string;
  now: number;
  fee?: number;
};
function matches(a: Scope, b: Scope) {
  return (
    a.league === b.league &&
    a.patch === b.patch &&
    a.manifest === b.manifest &&
    a.revision === b.revision
  );
}
export function convert(input: QuoteInput, observed: Snapshot): Quote {
  const q = z
    .strictObject({
      scope,
      units: z.array(id).nonempty(),
      amount: pos,
      from: id,
      to: id,
      now: time,
      fee: z.number().min(0).lt(1).optional(),
    })
    .parse(input);
  const p = snapshot.parse(observed);
  if (!matches(q.scope, p) || p.expiresAt <= p.at || p.at > q.now)
    throw Error("Incompatible evidence");
  const names = Object.fromEntries(q.units.map((x) => [x, x]));
  const fx = currencyService({
    league: p.league,
    patch: p.patch,
    account: q.to,
    names,
    labels: names,
    manual: [],
    provider: p,
  });
  const result = fx.quote(q.amount, q.from, q.to, q.now);
  return {
    ...result,
    amount: result.amount === null ? null : result.amount * (1 - (q.fee ?? 0)),
    source: p.source,
  };
}
export type Provider = {
  id: string;
  read: (scope: Scope, signal: AbortSignal) => Promise<Snapshot>;
  close?: () => Promise<void>;
};
export type Exchange = {
  refresh: () => Promise<void>;
  quote: (input: QuoteInput) => Quote;
  close: () => Promise<void>;
};
export function exchange(
  context: Scope,
  provider: Provider,
  cooldown?: number,
): Exchange {
  const binding = scope.parse(context),
    controller = new AbortController();
  const interval = time.parse(cooldown ?? 60000);
  const name = id.parse(provider.id);
  let next = 0,
    current: Snapshot | undefined,
    closing: Promise<void> | undefined,
    busy = false;
  return {
    async refresh() {
      if (controller.signal.aborted || busy || Date.now() < next)
        throw Error("Unavailable");
      busy = true;
      next = Date.now() + interval;
      try {
        const p = validatedSnapshot(
          binding,
          await provider.read({ ...binding }, controller.signal),
          Date.now(),
        );
        controller.signal.throwIfAborted();
        if (p.source !== name || (current && current.at > p.at))
          throw Error("Incompatible provider");
        current = p;
      } finally {
        busy = false;
      }
    },
    quote(input) {
      if (!current || controller.signal.aborted) throw Error("Unavailable");
      return convert(input, current);
    },
    close() {
      controller.abort();
      current = undefined;
      return (closing ??= Promise.resolve().then(() => provider.close?.()));
    },
  };
}
export type ItemState = {
  rarity: string;
  category: string;
  level: number;
  tags: string[];
  containers: {
    id: string;
    limit: number;
    groups: string[];
    installed: string[];
  }[];
};
export type Action = {
  id: string;
  name: string;
  from: string;
  costs: string[];
  conditions: { level: number; categories: string[]; tags: string[] };
  effects: { op: string; version?: number; value: string | number }[];
};
export type Projection = {
  id: string;
  eligible: boolean;
  reason: string;
  cost: number | null;
  outcomes: { group: string; mass: number | null; item: ItemState }[];
};
export function simulate(
  item: ItemState,
  action: Action,
  prices: Record<string, number>,
  weights: Record<string, number | null>,
): Projection {
  const s = z
    .strictObject({
      rarity: id,
      category: id,
      level: time,
      tags: z.array(id),
      containers: z.array(
        z.strictObject({
          id,
          limit: time,
          groups: z.array(id),
          installed: z.array(id),
        }),
      ),
    })
    .parse(item);
  const a = z
    .strictObject({
      id,
      name: id,
      from: id,
      costs: z.array(id).nonempty(),
      conditions: z.strictObject({
        level: time,
        categories: z.array(id),
        tags: z.array(id),
      }),
      effects: z.array(
        z.strictObject({
          op: id,
          version: z.int().positive().optional(),
          value: z.union([id, z.number()]),
        }),
      ),
    })
    .parse(action);
  const paid = z.record(id, pos).parse(prices),
    odds = z.record(id, pos.nullable()).parse(weights);
  validateContainers(s.containers);
  if (
    s.containers.some(
      (x) =>
        x.installed.length > x.limit ||
        new Set(x.installed).size !== x.installed.length ||
        x.installed.some((g) => !x.groups.includes(g)),
    )
  )
    throw Error("Invalid installed groups");
  const plan = compileAction(a, (x) => x);
  const c = a.conditions;
  const blocked = (reason: string): Projection => ({
    id: a.id,
    eligible: false,
    reason,
    cost: null,
    outcomes: [],
  });
  if (
    s.rarity !== plan.from ||
    s.level < c.level ||
    (c.categories.length && !c.categories.includes(s.category)) ||
    c.tags.some((t) => !s.tags.includes(t))
  )
    return blocked("Ineligible");
  if (
    plan.change ||
    plan.rescan ||
    plan.floor ||
    plan.ceiling !== undefined ||
    plan.side
  )
    return blocked(plan.rescan ?? "Detailed tier evidence required");
  const installed = new Set(s.containers.flatMap((x) => x.installed));
  const choices = s.containers.flatMap((x, index) =>
    (plan.container && x.id !== plan.container) || x.installed.length >= x.limit
      ? []
      : x.groups
          .filter((g) => !installed.has(g) && (!plan.force || plan.force === g))
          .map((group) => ({ index, group })),
  );
  if (!choices.length) return blocked("No available group");
  if (new Set(choices.map((x) => x.group)).size !== choices.length)
    return blocked("Ambiguous container");
  const total = choices.reduce((n, x) => n + (odds[x.group] ?? NaN), 0);
  const cost = a.costs.reduce((n, x) => n + (paid[x] ?? NaN), 0);
  return {
    id: a.id,
    eligible: true,
    reason: "Rescan manually",
    cost: Number.isFinite(cost) ? cost : null,
    outcomes: choices.map(({ index, group }) => {
      const item = structuredClone(s);
      item.rarity = plan.to;
      item.containers[index]!.installed.push(group);
      return {
        item,
        group,
        mass: plan.force
          ? 1
          : Number.isFinite(total)
            ? odds[group]! / total
            : null,
      };
    }),
  };
}

export type Observation = {
  id: string;
  kind: "sale" | "estimate" | "ask";
  unit: string;
  value: number;
  source: string;
  at: number;
  corrects?: string | undefined;
};
export type Valuation = {
  amount: number | null;
  reason: string;
  currencyId: string;
  confidence: string;
  sources: string[];
  asks: number[];
};
export type ValuationPolicy = "gross" | "net";
export type SalePolicy = (
  confirmed: ReadonlyArray<Readonly<Observation>>,
  unit: string,
) => number | null;
export function valueMarket(
  input: Observation[],
  unit: string,
  now: number,
  policy: ValuationPolicy | SalePolicy,
  fee: number,
): Valuation {
  const rows = z
    .array(
      z.strictObject({
        id,
        kind: z.enum(["sale", "estimate", "ask"]),
        unit: id,
        value: pos,
        source: id,
        at: time,
        corrects: id.optional(),
      }),
    )
    .parse(input);
  id.parse(unit);
  time.parse(now);
  if (typeof policy !== "function") z.enum(["gross", "net"]).parse(policy);
  const byId = new Map(rows.map((x) => [x.id, x]));
  if (byId.size !== rows.length) throw Error("Duplicate observation");
  const replaced = new Set<string>();
  for (const x of rows)
    if (x.corrects) {
      const old = byId.get(x.corrects);
      if (
        !old ||
        old.at >= x.at ||
        old.kind !== x.kind ||
        replaced.has(old.id) ||
        x.at > now
      )
        throw Error("Invalid correction");
      replaced.add(old.id);
    }
  const current = rows.filter(
    (x) =>
      x.unit === unit &&
      !replaced.has(x.id) &&
      x.at <= now &&
      now - x.at < 3600000,
  );
  const sales = current.filter((x) => x.kind === "sale");
  const first = sales[0];
  const reason = !first
    ? "Missing confirmed sale"
    : sales.some((x) => x.value !== first.value)
      ? "Conflicting sales"
      : "";
  const amount =
    first && !reason
      ? typeof policy === "function"
        ? pos.nullable().parse(policy(structuredClone(sales), unit))
        : proceeds(first.value, policy, fee)
      : null;
  return {
    amount,
    reason: reason || (amount === null ? "Policy abstained" : ""),
    currencyId: unit,
    confidence: amount === null ? "Low" : "Supported",
    sources: sales.map((x) => x.source),
    asks: current.filter((x) => x.kind === "ask").map((x) => x.value),
  };
}
export function proceeds(
  amount: number,
  policy: ValuationPolicy,
  fee: number,
): number {
  return (
    pos.parse(amount) *
    (z.enum(["gross", "net"]).parse(policy) === "net"
      ? 1 - z.number().min(0).lt(1).parse(fee)
      : 1)
  );
}
export type BuildTarget = {
  id: string;
  stage: string;
  budget: number;
  state: "ignored" | "active" | "nerfed";
  factor?: number;
  goals: { alternatives: string[]; weight: number }[];
};
export type Demand = Scope & {
  id: string;
  at: number;
  source: string;
  confidence: number;
  popularity: number;
};
export type Fit = {
  id: string;
  score: number;
  missing: string[][];
  demand: Demand | null;
};
export function evaluateBuilds(
  context: Scope,
  stage: string,
  budget: number,
  groups: string[],
  targets: BuildTarget[],
  signals: Demand[],
  now: number,
): Fit[] {
  const selected = scope.parse(context);
  id.parse(stage);
  time.parse(now);
  z.number().nonnegative().parse(budget);
  const present = new Set(z.array(id).parse(groups));
  const ratio = z.number().min(0).max(1);
  const demand = z
    .array(
      scope.extend({
        id,
        at: time,
        source: id,
        confidence: ratio,
        popularity: ratio,
      }),
    )
    .parse(signals)
    .filter((x) => matches(selected, x) && x.at <= now && now - x.at < 3600000)
    .sort((a, b) => b.at - a.at);
  return z
    .array(
      z.strictObject({
        id,
        stage: id,
        budget: z.number().nonnegative(),
        state: z.enum(["ignored", "active", "nerfed"]),
        factor: pos.lt(1).optional(),
        goals: z.array(
          z.strictObject({ alternatives: z.array(id).nonempty(), weight: pos }),
        ),
      }),
    )
    .parse(targets)
    .flatMap((b) => {
      if (b.state === "ignored" || b.stage !== stage || b.budget > budget)
        return [];
      const factor = b.state === "nerfed" ? pos.lt(1).parse(b.factor) : 1;
      const missing: string[][] = [];
      let score = 0;
      for (const g of b.goals)
        if (g.alternatives.some((x) => present.has(x)))
          score += factor * g.weight;
        else missing.push(g.alternatives);
      return [
        {
          id: b.id,
          score,
          missing,
          demand: demand.find((x) => x.id === b.id) ?? null,
        },
      ];
    });
}

export function validatedSnapshot(
  context: Scope,
  input: unknown,
  now: number,
): Snapshot {
  const p = snapshot.parse(input);
  if (
    !matches(scope.parse(context), p) ||
    p.at > time.parse(now) ||
    p.expiresAt <= now ||
    p.pairs.some(([a, b]) => a === b)
  )
    throw Error("Invalid scope or expired provider");
  return p;
}
