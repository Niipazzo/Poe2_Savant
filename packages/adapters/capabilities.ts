import {
  saleConflict,
  proceeds as saleAmount,
  scoreGoals,
  fitsProfile,
} from "../../src/decisions";
export function proceeds(
  amount: number,
  policy: ValuationPolicy,
  fee: number,
): number {
  return saleAmount(amount, policy, fee);
}
import { validateContainers } from "../../src/identities";
import { z } from "zod";
import { currencyService } from "../../src/currencyService";
import {
  cost,
  rollExample,
  compileAction,
  canChange,
  tierLimit,
} from "../../src/actionPrograms";

import { approveRelease } from "../../src/releaseStore";
import {
  baseline,
  selection as activeRelease,
  capabilities as releaseCapabilities,
} from "../../src/release";
import { facts, compareInventory } from "../../src/knowledge";
import { createHash } from "node:crypto";
export type ReleaseParent = {
  sequence: number;
  id: string;
  game?: { league: string; patch: string; version: string; build: string };
  capabilities?: string[];
  removed?: string[];
};
export function compareRelease(
  activeExport: string,
  manifestBody: string,
  packageBody: string,
  prior: ReleaseParent,
  confirmed?: string[],
  expectedReview?: string,
): {
  digest: string;
  reviewKey: string;
  builds: { before: string[]; after: string[] };
  parent: string;
  source: string;
  checked: string;
  added: string[];
  changed: string[];
  missing: string[];
  removed: string[];
  affected: string[];
  impact: {
    id: string;
    path: string[];
    blockers: string[];
    status: string;
    substitutes: string[];
  }[];
} {
  const sha = (bytes: string) =>
    createHash("sha256").update(bytes).digest("hex");
  const digest = sha(manifestBody);
  // This is a preview. No approval file or release sequence is written.
  const parent = z
    .strictObject({
      sequence: z.int().nonnegative(),
      id: z.string().min(1),
      game: z
        .strictObject({ league: id, patch: id, version: id, build: id })
        .optional(),
      capabilities: z.array(z.enum(releaseCapabilities)).optional(),
      removed: z.array(id).optional(),
    })
    .parse(prior);
  const candidate = approveRelease(manifestBody, digest, parent);
  if (
    !candidate.format ||
    !candidate.provenance ||
    candidate.knowledge !== sha(packageBody)
  )
    throw Error("Unverified catalogue");
  function rows(bytes: string) {
    const list = facts.nonempty().parse(JSON.parse(bytes));
    const index = new Map(list.map((row) => [row.id, row]));
    if (index.size !== list.length) throw Error("Duplicate identity");
    return index;
  }
  const old = rows(activeExport),
    next = rows(packageBody);
  confirmed ??= [];
  const removed = new Set(z.array(z.string().min(1)).parse(confirmed));
  if (
    removed.size !== confirmed.length ||
    confirmed.some((x) => !old.has(x) || next.has(x))
  )
    throw Error("Invalid withdrawal");
  const priorRemoved = new Set(parent.removed ?? []);
  const exclusions = new Set([...priorRemoved, ...removed]);
  const missing = [...old.keys()].filter(
    (x) => !exclusions.has(x) && !next.has(x),
  );
  const added = [...next.keys()].filter((x) => !old.has(x));
  const changed = [...next.keys()].filter(
    (x) =>
      old.has(x) && JSON.stringify(old.get(x)) !== JSON.stringify(next.get(x)),
  );
  const known =
    parent.sequence === 0
      ? baseline
      : parent.id === activeRelease.id &&
          parent.sequence === activeRelease.sequence
        ? activeRelease
        : undefined;
  if (
    !known &&
    (!parent.game || !parent.capabilities) &&
    [...old.values()].some((x) => x.kind === "build")
  )
    throw Error("Supply the parent release scope and capabilities");
  const sourceScope = {
    game: parent.game ?? known?.game ?? baseline.game,
    capabilities: parent.capabilities ?? known?.capabilities ?? [],
  };
  const reviewKey = sha(
    JSON.stringify([
      sha(activeExport),
      parent,
      sourceScope,
      digest,
      [...exclusions].sort(),
    ]),
  );
  if (expectedReview !== undefined && expectedReview !== reviewKey)
    throw Error("Stale release review");
  const { impact, builds } = compareInventory(
    [...old.values()],
    [...next.values()],
    new Set([...added, ...changed, ...missing, ...confirmed]),
    exclusions,
    new Set(missing),
    sourceScope,
    candidate,
    priorRemoved,
  );
  return {
    digest,
    reviewKey,
    builds,
    parent: sha(activeExport),
    source: new URL(candidate.provenance.source).origin,
    checked: candidate.provenance.checked,
    added,
    changed,
    missing,
    removed: [...removed],
    affected: impact.map((x) => x.id),
    impact,
  };
}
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
  snapshot: () => Snapshot;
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
    snapshot() {
      if (!current || controller.signal.aborted) throw Error("Unavailable");
      return structuredClone(current);
    },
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
export function bindProvider(
  context: Scope,
  provider: Provider,
  host: { supply: (token: number, data: Snapshot) => Promise<{ ok: boolean }> },
  cooldown?: number,
): { close: () => Promise<void>; refresh: (token: number) => Promise<void> } {
  const source = exchange(context, provider, cooldown);
  return {
    close: source.close,
    async refresh(token: number) {
      await source.refresh();
      const reply = await host.supply(token, source.snapshot());
      if (!reply.ok) throw Error("Host rejected stale provider");
    },
  };
}
export type ItemState = {
  rolls?:
    Record<string, { value: number; range: [number, number] }> | undefined;
  protectedGroups?: string[] | undefined;
  tiers?:
    Record<string, { level: number; side: "Prefix" | "Suffix" }> | undefined;
  rarity: string;
  category: string;
  level: number;
  tags: string[];
  containers: {
    id: string;
    limit: number;
    groups: string[];
    installed: string[];
    requires?: string | undefined;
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
import { resolveKnowledge } from "../../src/knowledge";
import { reference, resolvePool } from "../../src/pools";
import { parseItem } from "../../src/parser";
import { release } from "../../src/gameContext";
import { preview, removalOptions } from "../../src/preview";
export function simulateDetailed(
  activeExport: string,
  scan: string,
  action: string,
  selection: {
    remove?: number;
    ids?: string[];
    variant?: "Base" | "Greater" | "Perfect";
    edge?: "low" | "high";
  },
  prices: Record<string, number>,
  retired?: string[],
): {
  eligible: boolean;
  reason: string;
  stop: string;
  choices: string[];
  removals: number[];
  after: string[];
  rarity: string;
  inputs: string[];
  cost: number | null;
  mass: number | null;
  values: number[];
  originalIndices: (number | null)[];
} {
  const active = resolveKnowledge(
    facts.nonempty().parse(JSON.parse(activeExport)),
    new Set(z.array(id).parse(retired ?? [])),
    reference,
    "projection",
  );
  const item = parseItem(z.string().parse(scan), active.acquisition);
  if (item.status !== "Item")
    throw Error("A supported equipment scan is required");
  const view = {
    ...resolvePool([active.pool], item, release),
    actions: active.actions,
    retired: [...active.retired],
    resources: [...active.resources.values()],
    techniques: active.acquisition.classes.get(item.category)?.techniques ?? [],
    unavailable: [...active.blocked],
  };
  const pick = z
    .strictObject({
      remove: z.int().nonnegative().optional(),
      ids: z.array(id).max(32).optional(),
      variant: z.enum(["Base", "Greater", "Perfect"]).optional(),
      edge: z.enum(["low", "high"]).optional(),
    })
    .parse(selection);
  const p = preview(view, id.parse(action), {
    remove: pick.remove,
    ...(pick.ids ? { ids: pick.ids } : {}),
    ...(pick.variant ? { variant: pick.variant } : {}),
    ...(pick.edge ? { edge: pick.edge } : {}),
  });
  const inputs = p.inputIds;
  const paid = z.record(id, pos).parse(prices);
  return {
    eligible: !!p.used,
    reason: p.reason,
    stop: p.stop,
    choices: p.choices.map((t) => t.id),
    removals: p.selectRemoval ? removalOptions(view, action, pick.variant) : [],
    after: (p.used ? p.after : p.before).map((t) => t.id),
    rarity: p.used ? (p.rarity ?? item.rarity) : item.rarity,
    inputs,
    cost: p.used ? cost(inputs, paid) : null,
    mass: p.mass,
    values: p.used ? p.values : [],
    originalIndices: p.used ? p.originalIndices : p.before.map((_, i) => i),
  };
}
export function simulate(
  item: ItemState,
  action: Action,
  prices: Record<string, number>,
  weights: Record<string, number | null>,
): Projection {
  const s = z
    .strictObject({
      rolls: z
        .record(
          id,
          z
            .strictObject({
              value: z.number(),
              range: z.tuple([z.number(), z.number()]),
            })
            .refine(
              (r) =>
                r.value >= Math.min(...r.range) &&
                r.value <= Math.max(...r.range),
            ),
        )
        .optional(),
      protectedGroups: z.array(id).optional(),
      tiers: z
        .record(
          id,
          z.strictObject({ level: time, side: z.enum(["Prefix", "Suffix"]) }),
        )
        .optional(),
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
          requires: id.optional(),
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
  if (plan.rescan) return blocked(plan.rescan);
  const charge = cost(a.costs, paid);
  const populated = (name: string) =>
    s.containers.some((x) => x.id === name && x.installed.length);
  if (
    s.containers.some(
      (x) => x.installed.length && x.requires && !populated(x.requires),
    )
  )
    return blocked("Missing required container");
  if (plan.floor > s.level) return blocked("Item level below floor");
  const available = s.containers.flatMap((x) => x.installed);
  if (plan.change) {
    const mode = plan.change.mode;
    if (plan.change.sequential)
      return blocked(
        "Detailed tier evidence required. Supply a scan and active export to simulateDetailed for spawn tags and container eligibility.",
      );
    if (mode !== "remove" && mode !== "reroll")
      return blocked("Detailed tier evidence required");
    if (mode === "remove" && available.length < 2)
      return blocked("Last-affix removal unverified.");
    if (plan.side && available.some((g) => !s.tiers?.[g]))
      return blocked("Missing side evidence");
    const targets = available.filter(
      (g) =>
        canChange(g, plan.protectedGroups) &&
        canChange(g, s.protectedGroups) &&
        (!plan.side || s.tiers?.[g]?.side === plan.side),
    );
    if (!targets.length) return blocked("No verified targets for " + mode);
    if (mode === "reroll") {
      if (available.some((g) => !s.rolls?.[g]))
        return blocked("Missing roll ranges");
      if (
        !targets.some((g) => {
          const [a, b] = s.rolls![g]!.range;
          return a !== b;
        })
      )
        return blocked("No variable explicit rolls.");
      return {
        id: a.id,
        cost: charge,
        eligible: true,
        reason: "Range examples only. Rescan manually",
        outcomes: (["low", "high"] as const).map((edge) => {
          const item = structuredClone(s);
          for (const g of targets) {
            const roll = item.rolls![g]!;
            roll.value = rollExample(roll.range, edge);
          }
          return { group: edge, item, mass: null };
        }),
      };
    }
    const outcomes = targets.map((group) => {
      const item = structuredClone(s);
      if (item.rolls) delete item.rolls[group];
      for (const x of item.containers)
        x.installed = x.installed.filter((g) => g !== group);
      return { item, group, mass: null };
    });
    if (
      outcomes.some(({ item }) =>
        item.containers.some(
          (x) =>
            x.installed.length &&
            x.requires &&
            !item.containers.some(
              (y) => y.id === x.requires && y.installed.length,
            ),
        ),
      )
    )
      return blocked("Removal breaks container requirement.");
    return {
      id: a.id,
      cost: charge,
      eligible: true,
      reason: "Removal weights unknown. Rescan manually",
      outcomes,
    };
  }
  if (
    (plan.side || plan.floor || plan.ceiling !== undefined) &&
    s.containers.some((x) =>
      x.groups.some(
        (g) =>
          !available.includes(g) &&
          (!plan.force || plan.force === g) &&
          !s.tiers?.[g],
      ),
    )
  )
    return blocked("Detailed tier evidence required");
  const installed = new Set(s.containers.flatMap((x) => x.installed));
  let uncertain = false;
  const choices = s.containers.flatMap((x, index) =>
    (x.requires && !populated(x.requires)) ||
    (plan.container && x.id !== plan.container) ||
    x.installed.length >= x.limit
      ? []
      : x.groups
          .filter((g) => {
            if (installed.has(g) || (plan.force && plan.force !== g))
              return false;
            const t = s.tiers?.[g];
            if (!t) return true;
            if (plan.side && t.side !== plan.side) return false;
            const limit = tierLimit(plan, t.level, s.level);
            if (limit === "Below verified floor") uncertain = true;
            return !limit;
          })
          .map((group) => ({ index, group })),
  );
  if (!choices.length) return blocked("No available group");
  if (new Set(choices.map((x) => x.group)).size !== choices.length)
    return blocked("Ambiguous container");
  const total = choices.reduce((n, x) => n + (odds[x.group] ?? NaN), 0);

  return {
    id: a.id,
    eligible: true,
    reason: uncertain
      ? "Minimum-level exceptions unresolved."
      : "Rescan manually",
    cost: charge,
    outcomes: choices.map(({ index, group }) => {
      const item = structuredClone(s);
      item.rarity = plan.to;
      item.containers[index]!.installed.push(group);
      return {
        item,
        group,
        mass: plan.force
          ? 1
          : !uncertain && Number.isFinite(total)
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
  exchangeEvidence?: { scope: Scope; units: string[]; snapshot: Snapshot },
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
  const current: Observation[] = [];
  let unavailable = false;
  for (const x of rows) {
    if (replaced.has(x.id) || x.at > now || now - x.at >= 3600000) continue;
    if (x.unit === unit) {
      current.push(x);
      continue;
    }
    const quote =
      exchangeEvidence &&
      convert(
        {
          scope: exchangeEvidence.scope,
          units: exchangeEvidence.units,
          from: x.unit,
          to: unit,
          amount: x.value,
          now,
        },
        exchangeEvidence.snapshot,
      );
    if (quote?.trusted && quote.amount !== null)
      current.push({ ...x, unit, value: quote.amount });
    else if (x.kind !== "ask") unavailable = true;
  }
  const sales = current.filter((x) => x.kind === "sale");
  const first = sales[0];
  const reason = unavailable
    ? "Unreliable sale conversion"
    : !first
      ? "Missing confirmed sale"
      : saleConflict(
            first.value,
            current.filter((x) => x.kind !== "ask").map((x) => x.value),
          )
        ? "Conflicting sale evidence"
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

export type BuildTarget = {
  id: string;
  stage: string;
  budget: number;
  unit?: string;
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
  unit?: string,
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
        unit: id.optional(),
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
      if (
        b.state === "ignored" ||
        !fitsProfile(
          { ...b, unit: b.unit ?? "" },
          { stage, budget, unit: unit === undefined ? "" : id.parse(unit) },
        )
      )
        return [];
      const factor = b.state === "nerfed" ? pos.lt(1).parse(b.factor) : 1;
      const { score, missing: unmet } = scoreGoals(
        b.goals.map((g) => ({ all: [g.alternatives], weight: g.weight })),
        factor,
        (alts) => alts.some((x) => present.has(x)),
      );
      const missing = unmet.flatMap((x) => x.requirements);
      return [
        {
          id: b.id,
          score,
          missing,
          demand: demand.find((x) => x.id === b.id) ?? null,
        },
      ];
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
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

import { prepareCandidate, localReader } from "./patchEvidence";
export type PatchRequest = {
  activeExport: string;
  prior: ReleaseParent;
  scope: { league: string; patch: string; version: string; build: string };
  capabilities: ("inspection" | "market" | "crafting" | "builds")[];
  source: string;
  earliest: string;
};
export type PatchResult =
  | {
      status: "review";
      manifest: string;
      body: string;
      coverageGaps: string[];
      revisions: { id: string; revision: number }[];
      review: ReturnType<typeof compareRelease>;
    }
  | { status: "quarantined" | "cancelled"; reason: string };
export type PatchReader = {
  read: (signal: AbortSignal) => Promise<string>;
  close: () => void;
};
export function localPatchSource(bytes: string): PatchReader {
  return localReader(bytes);
}
export function patchSession(reader: PatchReader): {
  refresh: (request: PatchRequest) => Promise<PatchResult>;
  cancel: () => void;
  close: () => void;
} {
  let pending: AbortController | undefined;
  let closed = false;
  const cancel = () => {
    pending?.abort();
    pending = undefined;
  };
  const cancelled: PatchResult = {
    status: "cancelled",
    reason: "Patch request is no longer active",
  };
  return {
    cancel,
    close() {
      if (!closed) {
        closed = true;
        cancel();
        reader.close();
      }
    },
    async refresh(request) {
      if (closed) return cancelled;
      cancel();
      const task = new AbortController();
      pending = task;
      try {
        const pinned = structuredClone(request);
        const bytes = await Promise.race([
          reader.read(task.signal),
          new Promise<null>((resolve) =>
            task.signal.addEventListener("abort", () => resolve(null), {
              once: true,
            }),
          ),
        ]);
        if (task.signal.aborted || bytes === null) return cancelled;
        return prepareCandidate(bytes, pinned, compareRelease);
      } catch (error) {
        return task.signal.aborted
          ? cancelled
          : {
              status: "quarantined",
              reason:
                error instanceof Error ? error.message : "Patch read failed",
            };
      } finally {
        if (pending === task) pending = undefined;
      }
    },
  };
}
