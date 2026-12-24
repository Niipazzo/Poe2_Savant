import { PriceDisplay } from "../../src/priceDisplay";
import { cost } from "../../src/actionPrograms";
import type { PricedInspection } from "../../src/pricing";
import type { Profiles, Limits, Profile } from "../../src/financial";
import type { Session } from "../../src/sessions";
import { z } from "zod";
const token = z.int().nonnegative();
const text = z.string().trim().min(1).max(512);
const envelope = { version: z.literal(1) };
const scoped = { ...envelope, token };
const step = z.discriminatedUnion("op", [
  z.strictObject({
    op: z.literal("route"),
    pin: z.string().min(1).max(8192).nullable(),
  }),
  z.strictObject({
    op: z.literal("target"),
    target: z.strictObject({ group: text, label: text }).nullable(),
  }),
  z.strictObject({ op: z.literal("review") }),
  z.strictObject({
    op: z.literal("correct"),
    step: z.int().positive(),
    cost: z.number().nonnegative(),
  }),
  z.strictObject({
    op: z.literal("gap"),
    reason: text,
    cost: z.number().nonnegative().nullable(),
  }),
  z.strictObject({
    op: z.literal("reveal"),
    echo: z.boolean(),
    cost: z.number().nonnegative().nullable(),
    estimated: z.boolean().optional(),
  }),
  z.strictObject({
    op: z.literal("confirm"),
    additional: z.array(text).max(8).optional(),
    additionalQuantities: z
      .array(z.int().positive().max(100000))
      .max(8)
      .optional(),
    currency: text,
    quantity: z.int().positive(),
    cost: z.number().nonnegative().nullable(),
    explicit: z.literal(true),
    estimated: z.boolean().optional(),
  }),
]);
const command = z.discriminatedUnion("op", [
  z.strictObject({
    ...scoped,
    op: z.literal("capture"),
    command: z.union([
      z.null(),
      z.strictObject({ enable: z.boolean() }),
      z.strictObject({ remove: z.int().positive() }),
      z.strictObject({
        edit: z.int().positive(),
        name: text,
        base: text,
        level: z.int().positive(),
        amount: z.number().positive(),
        unit: text,
        mods: z.array(text).min(1).max(24),
      }),
    ]),
  }),
  z.strictObject({
    ...scoped,
    op: z.literal("buildProfile"),
    profile: z
      .strictObject({
        stage: text,
        budget: z.number().nonnegative(),
        unit: text,
      })
      .nullable(),
  }),
  z.strictObject({ ...scoped, op: z.literal("preview") }),
  z.strictObject({
    ...scoped,
    op: z.literal("valuation"),
    policy: z.enum(["gross", "net"]),
    fee: z.number().min(0).lt(1),
  }),
  z.strictObject({
    ...scoped,
    op: z.literal("activate"),
    digest: z.string().regex(/^[a-f0-9]{64}$/),
  }),
  z.strictObject({
    ...scoped,
    op: z.literal("reference"),
    account: text,
    display: text,
  }),
  z.strictObject({
    ...scoped,
    op: z.literal("quote"),
    from: text,
    to: text,
    amount: z.number().positive(),
  }),
  z.strictObject({
    ...scoped,
    op: z.literal("favourite"),
    id: text,
    enabled: z.boolean(),
  }),
  z.strictObject({
    ...scoped,
    op: z.literal("rates"),
    raw: z.string().trim().min(1).max(64000),
  }),
  z.strictObject({ ...scoped, op: z.literal("refresh") }),
  z.strictObject({ ...scoped, op: z.literal("league"), league: text }),
  z.strictObject({ ...envelope, op: z.literal("check") }),
  z.strictObject({
    ...scoped,
    op: z.literal("record"),
    key: z.uuid(),
    purpose: z.enum(["As-is", "Sale", "Listing", "Hit", "Miss", "Checked"]),
    value: z.number().positive(),
    currency: text,
    note: z.string().trim().min(1).max(240),
    corrects: text.optional(),
  }),
  z.strictObject({
    ...scoped,
    op: z.literal("step"),
    id: text,
    revision: token,
    command: step,
  }),
  z.strictObject({ ...scoped, op: z.literal("history"), offset: token }),
  z.strictObject({
    ...scoped,
    op: z.literal("settings"),
    size: z.enum(["Small", "Medium", "Large"]),
    corner: z.enum(["Top left", "Top right", "Bottom left", "Bottom right"]),
    scanUnits: z
      .array(text)
      .min(1)
      .max(3)
      .refine((a) => new Set(a).size === a.length)
      .optional(),
    shortcut: z.enum(["", "Ctrl+C"]),
  }),
  z.strictObject({
    ...scoped,
    op: z.literal("approve"),
    digest: z.string().regex(/^[a-f0-9]{64}$/),
  }),
  z.strictObject({ ...envelope, op: z.literal("read") }),
  z.strictObject({
    ...envelope,
    op: z.literal("inspect"),
    text: z.string().trim().min(1).max(64000),
  }),

  z.strictObject({
    ...envelope,
    op: z.literal("profile"),
    token,
    profile: z.enum(["Balanced", "Conservative", "Aggressive"]),
    account: text,
    display: text,
    limits: z.strictObject({
      trade: z.number().nonnegative(),
      investment: z.number().nonnegative(),
      profit: z.number().nonnegative(),
      loss: z.number().min(0).max(100),
      roi: z.number().nonnegative(),
    }),
  }),
  z.strictObject({
    ...envelope,
    op: z.literal("session"),
    token,
    id: text.nullable(),
    revision: token,
    action: z.enum(["start", "stop", "ignore"]),
  }),
  z.strictObject({ ...envelope, op: z.literal("cancel"), token }),
]);
export type Request = z.infer<typeof command>;
export function decodeRequest(value: unknown) {
  const result = command.safeParse(value);
  return result.success ? result.data : null;
}
export type Plan = {
  id: string;
  name: string;
  inputs: string[];
  cost: number | null;
  expected: number | null;
  maximum: number | null;
  formatted: {
    cost: string;
    profit: string;
    expected: string;
    maximum: string;
  };
  profit: number | null;
  loss: number | null;
  reason: string;
  recovery: null | { tier: string; name: string; inputs: string[] };
};
export type InspectionCard = {
  strategy: string | null;
  fit: string[];
  fitDetails?: { id: string; score: number; missing: string[][] }[];
  targets: { group: string; weight: number }[];
  recipes: string[];
  goals: string[];
  routes: { key: string; reason: string; warning: string }[];
  options: {
    id: string;
    name: string;
    inputs: string[];
    cost: number | null;
    effect: string;
    detail: string;
  }[];
  simulation: null | {
    id: string;
    cost: number | null;
    reason: string;
    branches: {
      result: string;
      mass: number | null;
      stop: string;
      rarity: string;
    }[];
  };

  name: string;
  base: string;
  category: string;
  level: number;
  rarity: string;
  modifiers: string[];
  catalogue: {
    base: string | null;
    defence: string | null;
    open: { Prefix: number; Suffix: number } | null;
    eligible: string[] | null;
    blocked: string[];
    lines: {
      header: string | null;
      group: string | null;
      tags: string[] | null;
      side: string | null;
      level: number | null;
      ranges: string[] | null;
      values: number[];
      tier: number | null;
      state: string;
      reason: string;
    }[];
  };
  verdict: "Sell" | "Vendor" | "Manual Review" | "Craft";
  reason: string;
  valuationReason: string;
  confidence: string;
  source: string | null;
  amount: number | null;
  price: string;
  unit: string;
  at: number | null;
  stale: boolean;
  action: string | null;
  plans: Plan[];
  stop: string;
  restrictions: string[];
  ranges: { label: string; low: number; high: number; source: string }[];
};
export type KnowledgeStatus = {
  version: string;
  build: string;
  patch: string;
  league: string;
  revision: string;
  source: string;
  checked: string;
  status: string;
  blocked: boolean;
  detail: string;
};
import {
  balance,
  estimatedSpend,
  revealSide,
  finalModifiers,
  stepChanges,
  type StepRates,
} from "../../src/sessions";
export type Receipt = {
  modifiers: ReturnType<typeof finalModifiers>;
  rarity: string;
  base: string | null;
  sales: { at: number; amount: number; currency: string }[];
  id: string;
  league: string;
  patch: string;
  spent: number;
  estimated: number | null;
  remaining: number | null;
  includesEstimate: boolean;
  name: string;
  target: string | null;
  pin: string | null;
  closed: string | null;
  started: number;
  currency: string;
  events: {
    action: string;
    changes: string[];
    quantity: number | null;
    estimated: boolean;
    step: number;
    cost: number | null;
    corrects: number | null;
    kind: string;
    currency: string | null;
    at: number;
  }[];
};
export type ClientState = {
  flash?: string;
  manifest: string;
  capabilities: string[];
  valuation: "gross" | "net";
  fee: number;
  capture?: {
    enabled: boolean;
    busy: boolean;
    status: string;
    rows: {
      id: number;
      name: string;
      base: string;
      level: number;
      amount: number;
      unit: string;
      mods: string[];
      at: number;
      league: string;
      patch: string;
      seen: number;
      grade: string;
      pending: boolean;
      reasons: string[];
    }[];
  };
  review: null | {
    changes: string[];
    digest: string;
    kind: string;
    source: string;
    checked: string;
    removed: string[];
    target: string;
    approved: boolean;
  };
  builds: { id: string; name: string; factor: number }[];
  settings: {
    size: "Small" | "Medium" | "Large";
    corner: "Top left" | "Top right" | "Bottom left" | "Bottom right";
    scanUnits: string[];
    shortcut: string;
    warning?: string;
    lastScan?: string;
  };

  history: Receipt[];
  historyOffset: number;
  version: 1;
  token: number;
  scope: string;
  observations: {
    id: string;
    purpose: string;
    currency: string;
    amount: number;
    at: number;
    note: string;
    corrects: string | null;
  }[];
  asks: { median: number; count: number; oldest: number } | null;
  leagues: string[];
  favourites: string[];
  exchangeUnits: { id: string; label: string; category: string }[];
  quote: null | {
    ratio: number | null;
    from: string;
    to: string;
    input: number;
    amount: number | null;
    route: string[];
    at: number;
    confidence: string;
    trusted: boolean;
    reason: string;
    source: string;
  };
  feed: null | { at: number; next: number; failed: boolean };

  pending: string | null;
  result: InspectionCard | null;
  error: string | null;
  knowledge: KnowledgeStatus;
  profile: Profile;
  profiles: Profiles;
  limits: Limits;
  account: string;
  display: string;
  units: { id: string; label: string }[];
  unresolved: boolean;
  options: {
    profile: Profile;
    values: Limits;
    sources: Record<"trade" | "profit" | "investment", string>;
  }[];
  session:
    | (Receipt & {
        id: string;
        revision: number;
        pending: boolean;
        steps: number;
        reveal: ReturnType<typeof revealSide>;
        echoId: string | null;
        rates: StepRates;
      })
    | null;
};
export type Reply =
  | { ok: true; state: ClientState }
  | {
      ok: false;
      code: "invalid" | "stale" | "unavailable" | "unsupported";
      message: string;
    };
export type Client = {
  onMarket?: (fn: () => void) => () => void;
  request: (input: Request) => Promise<Reply>;
  subscribe: (listener: (s: ClientState) => void) => () => void;
};
export function receipt(s: Session): Receipt {
  return {
    sales: [],
    modifiers: finalModifiers(s),
    rarity: s.current.item.rarity,
    base: s.current.item.base,
    id: s.id,
    league: s.initial.scope.league,
    patch: s.initial.scope.patch,
    spent: balance(s).spent,
    estimated: estimatedSpend(s, s.current.costs),
    remaining: balance(s).remaining,
    includesEstimate: !!balance(s).estimated,
    name: s.current.item.name,
    target: s.target?.group ?? null,
    pin: s.routePin ?? null,
    closed: s.closed,
    started: s.started,
    currency: s.initial.scope.accounting ?? "Ex",
    events: s.events.map((event) => {
      const { step, cost, corrects, kind, currency, at, quantity, estimated } =
        event;
      return {
        action: [
          event.outcome === "revealed" ? event.reason : null,
          currency ? quantity + " " + currency : null,
          ...(event.additional ?? []).map(
            (name, i) => (event.additionalQuantities?.[i] ?? 1) + " " + name,
          ),
        ]
          .filter(Boolean)
          .join(" + "),
        changes: stepChanges(event),
        quantity,
        estimated: !!estimated,
        step,
        cost,
        corrects,
        kind,
        currency,
        at,
      };
    }),
  };
}
export function sessionInfo(
  s: Session | null | undefined,
  rates: StepRates = {},
  echoId: string | null = null,
): ClientState["session"] {
  return s && !s.closed
    ? {
        ...receipt(s),
        id: s.id,
        revision: s.revision,
        pending: !!s.pending,
        steps: s.events.length,
        reveal: revealSide(s),
        echoId,
        rates: s.pending ? rates : {},
      }
    : null;
}
export function inspectionCard(p: PricedInspection): InspectionCard {
  const { workflow: w, inspected: item } = p;
  const display = new PriceDisplay(p.display);
  function amounts(
    first: number | null,
    profit: number | null = null,
    expected: number | null = null,
    maximum: number | null = null,
  ) {
    return {
      cost: first,
      expected,
      maximum,
      formatted: {
        cost: display.format(first),
        profit: display.format(profit),
        expected: display.format(expected),
        maximum: display.format(maximum),
      },
    };
  }
  const rows = p.advice?.rows ?? [];
  const plans: Plan[] = w.economics.map((entry) => {
    const a = p.view.actions?.find((x) => x.id === entry.id);
    const next = w.recoveries.find((r) => r.first === entry.id);
    const follow = next && p.view.actions?.find((x) => x.id === next.follow);
    return {
      id: entry.id,
      name: a?.name ?? entry.id,
      inputs: a?.inputs.map((x) => x.name) ?? [],
      ...amounts(
        rows.find((x) => x.actionId === entry.id)?.cost ??
          (a?.inputs.length
            ? cost(
                a.inputs.map((x) => x.name),
                p.rates.reliable,
              )
            : null),
        entry.stats?.profit,
        entry.stats?.spend,
        entry.stats?.max,
      ),
      profit: entry.stats?.profit ?? null,
      loss: entry.stats?.loss ?? null,
      reason: entry.reason,
      recovery:
        follow && a?.coverage?.follow
          ? {
              tier: a.coverage.follow.tier,
              name: follow.name,
              inputs: follow.inputs.map((x) => x.name),
            }
          : null,
    };
  });
  const action = w.decision.action ?? null;
  if (action && !plans.some((x) => x.id === action)) {
    const row = rows.find((x) => x.actionId === action || x.name === action);
    if (row)
      plans.unshift({
        id: action,
        name: row.label ?? row.name,
        inputs: row.inputs.map((x) => x.name),
        ...amounts(row.cost),
        profit: null,
        loss: null,
        reason: row.caution ?? "",
        recovery: null,
      });
  }
  return {
    strategy: p.candidate.guide.strategy?.id ?? null,
    fitDetails: p.view.fit.matches.map(({ id, score, missing }) => ({
      id,
      score,
      missing,
    })),
    fit: p.view.fit.matches.map((x) => x.name),
    targets: p.view.goals.targets.map(({ group, weight }) => ({
      group,
      weight,
    })),
    goals: [...new Set(p.view.input?.tiers.map((t) => t.group) ?? [])],
    recipes: p.matches.map((x) => x.id),
    routes: w.rankings.map(({ key, reason, warning }) => ({
      key,
      reason,
      warning,
    })),
    options: rows.map((x) => ({
      id: x.actionId ?? x.name,
      name: x.label ?? x.name,
      inputs: x.inputs.map((i) => i.name),
      cost: x.cost,
      effect: x.effect,
      detail: x.detail,
    })),
    simulation: w.simulation
      ? {
          id: w.simulation.actionId,
          cost: w.simulation.cost,
          reason: w.simulation.reason,
          branches: w.simulation.branches.map(
            ([result, mass, stop, rarity]) => ({
              result: String(result),
              mass: typeof mass === "number" ? mass : null,
              stop: String(stop ?? ""),
              rarity: String(rarity),
            }),
          ),
        }
      : null,
    name: item.name,
    base: item.base ?? item.name,
    category: item.category,
    level: item.level,
    rarity: item.rarity,
    catalogue: {
      base: item.summary?.base ?? null,
      defence: item.summary?.defence ?? null,
      open: item.summary?.open ?? null,
      eligible: item.pool?.preview ? null : (item.summary?.eligible ?? null),
      blocked: item.summary?.blocked ?? [],
      lines: item.mods.map((m, i) => {
        const line = item.summary?.lines[i];
        const check = item.checks?.find((c) => c.instance === m.instance);
        return {
          header: m.evidence,
          group: line?.group ?? null,
          tags: line?.tags ?? null,
          side: line?.side ?? m.type,
          level: line?.level ?? null,
          ranges: line?.ranges ?? null,
          values: m.values,
          tier: m.tier,
          state: line?.conflict
            ? "Conflict"
            : line?.ambiguous
              ? "Ambiguous"
              : (check?.state ?? "Unknown"),
          reason: line?.conflict
            ? "Catalogue conflict"
            : line?.ambiguous
              ? "Multiple catalogue matches"
              : (check?.reason ?? "No explicit tier check"),
        };
      }),
    },
    modifiers: item.mods.map((m) => m.text),
    verdict: w.decision.verdict,
    reason: w.decision.reason,
    action,
    price: display.format(w.valuation.amount, w.valuation.currencyId),
    amount: w.valuation.amount,
    unit: w.valuation.currencyId,
    at: w.valuation.at,
    source: w.valuation.source,
    valuationReason: w.valuation.reason,
    confidence: w.valuation.confidence,
    stale: p.candidate.stale,
    plans,
    stop: w.stop,
    restrictions: w.rankings.flatMap((x) =>
      [x.reason, x.warning].filter(Boolean),
    ),
    ranges: w.intervals.map(({ range: r }) => ({
      label:
        display.format(r.low, w.valuation.currencyId) +
        " to " +
        display.format(r.high, w.valuation.currencyId),
      low: r.low,
      high: r.high,
      source: r.sources.join(", "),
    })),
  };
}

import { limits as resolveLimits } from "../../src/financial";
export function policyState(
  profiles: Profiles,
  units: ClientState["units"],
  legacy: string,
  account = legacy,
  display = account,
) {
  const available = (id: string) => !!id && units.some((u) => u.id === id);
  const options = (["Balanced", "Conservative", "Aggressive"] as const).map(
    (profile) => {
      const sources = profiles.units?.[profile];
      return {
        profile,
        values: resolveLimits({ ...profiles, active: profile }),
        sources: {
          trade: sources?.trade ?? legacy,
          investment: sources?.investment ?? legacy,
          profit: sources?.profit ?? legacy,
        },
      };
    },
  );
  return {
    units,
    options,
    account,
    display,
    unresolved:
      !available(account) ||
      !available(display) ||
      options.some(
        (o) =>
          o.profile === profiles.active &&
          Object.values(o.sources).some((s) => !available(s)),
      ),
  };
}
export function changePolicy(
  old: Profiles,
  cmd: Extract<Request, { op: "profile" }>,
  units: ClientState["units"],
) {
  if (![cmd.account, cmd.display].every((id) => units.some((u) => u.id === id)))
    throw Error("Unavailable unit");
  return {
    ...old,
    active: cmd.profile,
    [cmd.profile]: cmd.limits,
    units: {
      ...old.units,
      [cmd.profile]: {
        profit: cmd.account,
        trade: cmd.account,
        investment: cmd.account,
      },
    },
  };
}
