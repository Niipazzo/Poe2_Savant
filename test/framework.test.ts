import { it, expect } from "vitest";
import { catalogue } from "../src/definitions";
import { reference } from "../src/pools";
import { names } from "../src/exchangeCatalogue";
import { resolveKnowledge, seed } from "../src/knowledge";
import { release } from "../src/gameContext";
import { initial } from "../src/financial";
import {
  inspectText,
  priceInspection,
  evaluationGate,
  compareRoutes,
  sessionCommand,
  saveEvaluation,
  type PricingRequest,
} from "../src/framework";
import { sandals, spanBoots, trail, route } from "./item-samples";

// Player copy, independent from the earlier Trail. CoW confirmed by the player. Exact build unspecified.
it("counts fractured suffixes, excludes the rune and withholds unsupported advice", async () => {
  const text = `Item Class: Boots
Rarity: Rare
Empyrean Trail
Bound Sandals
--------
Quality: +20% (augmented)
Energy Shield: 222 (augmented)
--------
Requires: Level 65, 86 Int
--------
Sockets: S
--------
Item Level: 81
--------
+18% to Fire Resistance (rune)
--------
{ Prefix Modifier "Cheetah's" (Tier: 2) — Speed }
30% increased Movement Speed
{ Prefix Modifier "Dauntless" (Tier: 3) — Energy Shield }
68(68-79)% increased Energy Shield
{ Prefix Modifier "Pulsing" (Tier: 2) — Energy Shield }
+42(42-47) to maximum Energy Shield
{ Fractured Suffix Modifier "of Convalescence" (Tier: 2) — Life }
15.2(13.1-18) Life Regeneration per second
{ Fractured Suffix Modifier "of the Sage" (Tier: 3) — Attribute }
+27(25-27) to Intelligence
{ Desecrated Suffix Modifier "of Archaeology" (Tier: 1) }
17(15-18)% increased Rarity of Items found
--------
Fractured Item`;
  const { inspectionCard } = await import("../packages/framework");
  const card = inspectionCard(
    priceInspection(
      inspect(env.active, text + "\nLeague: Conquerors of Wraeclast"),
      request,
    ),
  );
  expect(card.verdict).toBe("Manual Review");
  expect(card.catalogue).toMatchObject({
    base: "Bound Sandals",
    open: { Prefix: 0, Suffix: 0 },
    eligible: null,
  });
  expect(card.catalogue.lines.map((l) => [l.side, l.tier])).toEqual([
    ["Rune", null],
    ["Prefix", 2],
    ["Prefix", 3],
    ["Prefix", 2],
    ["Suffix", 2],
    ["Suffix", 3],
    ["Suffix", 1],
  ]);
  expect(card.catalogue.lines[4]).toMatchObject({
    group: "LifeRegeneration",
    values: [15.2],
    ranges: ["13.1–18"],
  });
  expect(
    card.catalogue.lines.filter((l) => !l.group && l.side !== "Rune"),
  ).toHaveLength(4);
});
it("separates copied boots rolls, catalogue bounds and gaps in pool coverage", async () => {
  const { inspectionCard } = await import("../packages/framework");
  const reviewed = { ...env.active, pool: reference };
  const read = (text: string) =>
    inspectionCard(priceInspection(inspect(reviewed, text), request)).catalogue;
  expect(read(sandals)).toMatchObject({
    open: { Prefix: 0, Suffix: 0 },
    lines: [
      { tier: 3, group: "MovementVelocity", state: "Verified" },
      { tier: 2, values: [13.9], ranges: ["13.1–18"] },
    ],
  });
  const span = read(spanBoots);
  expect(span.open).toEqual({ Prefix: 1, Suffix: 1 });
  expect(span.lines.map((l) => l.group)).toEqual([
    "IncreasedMana",
    "MovementVelocity",
    "ColdResistance",
    "ReducedChillDuration",
  ]);
  expect(span.lines[0]).toMatchObject({
    tier: 1,
    values: [108],
    ranges: ["105–124"],
    state: "Pending",
  });
  expect(read(trail).eligible).toBeNull();
  expect(
    read(spanBoots.replace("108(105-124)", "125(105-124)")).lines[0]?.state,
  ).toBe("Conflict");
});
const rows = seed(catalogue, reference, names);
const env = {
  active: resolveKnowledge(rows, new Set(), reference, "first"),
  game: release,
  scope: { ...release, unit: "Ex" as const },
};
const request: PricingRequest = {
  now: 100,
  scanId: 1,
  source: "paste",
  profiles: initial,
  session: null,
  newScan: true,
  market: {
    scope: env.scope,
    compatible: true,
    rates: [],
    quotes: [],
    items: [],
    feed: null,
    values: {},
    exchange: null,
    costs: { "Regal Orb": 2 },
  },
};
function inspect(active = env.active, text = route.pair) {
  const result = inspectText(text, { ...env, active });
  if (result.status !== "Item") throw Error("fixture");
  return result.inspection;
}
it("filters retired options before pricing, comparing or confirming", () => {
  const before = inspect();
  const priced = priceInspection(before, request);
  expect(
    compareRoutes(priced)?.options.some((o) => o.row.name === "Regal Orb"),
  ).toBe(true);
  const orb = rows.find(
    (r) => r.kind === "currency" && r.name === "Regal Orb",
  )!;
  const active = resolveKnowledge(rows, new Set([orb.id]), reference, "second");
  const after = priceInspection(inspect(active), request);
  expect(
    after.advice?.rows.some((r) => r.inputs.some((i) => i.id === orb.id)),
  ).toBe(false);
  expect(
    compareRoutes(after)?.options.some((o) => o.row.name === "Regal Orb"),
  ).toBe(false);
  expect(after.rates.reliable["Regal Orb"]).toBeUndefined();
  expect(() =>
    sessionCommand(
      { op: "confirm", currency: "Regal Orb", quantity: 1, cost: 2 },
      active,
      null,
      after,
    ),
  ).toThrow(/Retired/);
});
it("withholds recommendations on scope mismatch and preserves explicit parse failures", () => {
  expect(inspectText("invalid", env).status).not.toBe("Item");
  const priced = priceInspection(inspect(), {
    ...request,
    market: { ...request.market, scope: { ...env.scope, league: "other" } },
  });
  expect(priced.value.decision.verdict).toBe("Manual Review");
  expect(compareRoutes(priced)?.first).toBeUndefined();
});
it("blocks an unapproved game build and preserves session costs across rulesets", () => {
  const result = inspectText(route.pair, {
    ...env,
    game: { ...release, build: "99999999" },
  });
  if (result.status !== "Item") throw Error("fixture");
  const denied = priceInspection(result.inspection, request);
  expect(denied.value.decision.verdict).toBe("Manual Review");
  expect(denied.value.next).toBeUndefined();
  const prior = priceInspection(inspect(), request);
  const session = sessionCommand({ op: "start" }, env.active, null, prior);
  const later = inspect(resolveKnowledge(rows, new Set(), reference, "second"));
  const refresh = priceInspection(later, {
    ...request,
    newScan: false,
    session,
    market: { ...request.market, costs: { "Regal Orb": 200 } },
  });
  expect(refresh.session).toBe(session);
  if (!session) throw Error("session");
  const pinned = { ...session, routePin: "old" };
  const blocked = priceInspection(later, { ...request, session: pinned });
  expect(blocked.candidate.decision).toEqual(blocked.value.decision);
  expect(blocked.candidate.decision.reason).toContain(
    "Pinned route unavailable",
  );
  expect(
    priceInspection(later, {
      ...request,
      session: pinned,
      source: request.source === "game" ? "paste" : "game",
    }).value.next?.routePin,
  ).toBeFalsy();
  expect(() =>
    sessionCommand({ op: "route", pin: "old" }, env.active, session, refresh),
  ).toThrow("Different item");
  expect(refresh.session?.current.costs["Regal Orb"]).toBe(2);
  const stale = priceInspection(later, {
    ...request,
    market: { ...request.market, revision: "first" },
  });
  expect(stale.value.next).toBeUndefined();
  expect(stale.rates.reliable["Regal Orb"]).toBeUndefined();
});
it("rejects late replies from previous scans and previous knowledge", () => {
  const gate = evaluationGate();
  const a = gate.begin(inspect().context.key);
  const b = gate.begin(a.key);
  expect(gate.accepts(a)).toBe(false);
  expect(gate.accepts(b)).toBe(true);
  const c = gate.begin(
    inspect(resolveKnowledge(rows, new Set(), reference, "next")).context.key,
  );
  expect(gate.accepts({ ...b, token: c.token })).toBe(false);
  expect(gate.accepts(c)).toBe(true);
});

it("stages manual changes and applies corrections to the remaining budget", () => {
  const first = priceInspection(inspect(), request);
  const session = sessionCommand({ op: "start" }, env.active, null, first);
  const changed = inspect(env.active, route.hit);
  const second = priceInspection(changed, { ...request, scanId: 2, session });
  expect(second.value.next?.block).toMatch(/Reconcile/);
  const confirmed = sessionCommand(
    {
      op: "confirm",
      currency: "Regal Orb",
      quantity: 1,
      explicit: true,
      cost: null,
    },
    env.active,
    second.session,
    second,
  );
  const refresh = { ...request, scanId: 2, newScan: false };
  const unknown = priceInspection(changed, { ...refresh, session: confirmed });
  expect(unknown.value.next?.budget).toBeNull();
  const fixed = sessionCommand(
    { op: "correct", step: 1, cost: 2 },
    env.active,
    unknown.session,
    unknown,
  );
  const priced = priceInspection(changed, { ...refresh, session: fixed });
  expect(priced.budget?.spent).toBe(2);
  expect(priced.value.next?.budget).toBe(first.value.next!.budget! - 2);
});

it("restores the saved session when a newer scan overtakes a pending save", async () => {
  const gate = evaluationGate();
  const id = gate.begin("a");
  const first = priceInspection(inspect(), request);
  const session = sessionCommand({ op: "start" }, env.active, null, first);
  const pending = priceInspection(inspect(env.active, route.hit), {
    ...request,
    scanId: 2,
    session,
  }).session!;
  expect(pending.pending).toBeTruthy();
  const writes: (typeof session)[] = [];
  const saving = saveEvaluation(
    session,
    pending,
    () => gate.accepts(id),
    (s) => {
      writes.push(s);
      return Promise.resolve();
    },
  );
  gate.begin("b");
  expect(await saving).toBe(false);
  expect(writes).toEqual([pending, session]);
});

import { legalPrograms } from "../src/actionPools";
import { currencyService } from "../src/currencyService";
it("prices without a strategy and compares two verified paths against sale including losses", async () => {
  const facts = structuredClone(rows);
  const starter = facts.find((r) => r.kind === "strategy")!;
  const regal = facts.find((r) => r.id === "action:regal")!;
  if (regal.kind !== "action") throw Error();
  facts.push({
    ...regal,
    id: "action:second",
    name: "Second",
    costs: [...regal.costs, ...regal.costs],
  });
  const active = resolveKnowledge(
    facts,
    new Set([starter.id]),
    reference,
    "first",
  );
  const inspection = inspect(active);
  const view = inspection.item.pool;
  const input = view.input!;
  input.tiers = input.tiers
    .filter(
      (t) =>
        !view.blocked.includes(t.group) &&
        t.level <= input.level &&
        !t.adds.length,
    )
    .slice(0, 2)
    .map((t, i) => ({ ...t, weight: { kind: "confirmed", value: i ? 1 : 3 } }));
  const ledger = {
    ...env.scope,
    account: "ex",
    names: { "Exalted Orb": "ex", "Regal Orb": regal.costs[0]! },
    labels: {},
    manual: [{ from: regal.costs[0]!, to: "ex", price: 10, at: 100 }],
    provider: null,
  };
  const fx = currencyService(ledger);
  const market = {
    ...request.market,
    ledger,
    items: [
      {
        type: "Listing" as const,
        original: 500,
        currency: "Ex",
        converted: 500,
        at: 100,
      },
      {
        type: "Sale" as const,
        original: 40,
        currency: "Ex",
        converted: 40,
        at: 100,
      },
    ],
    conversions: { "Regal Orb": fx.quote(1, regal.costs[0]!, "ex", 100) },
  };
  const unknownBudget = priceInspection(inspection, {
    ...request,
    market: {
      ...market,
      ledger: { ...ledger, labels: { "Regal Orb": "Div" } },
    },
    profiles: {
      ...request.profiles,
      units: { [request.profiles.active]: { investment: "Div" } },
    },
  });
  expect(unknownBudget.candidate.policy.investment).toBe(0);
  expect(unknownBudget.value.decision.verdict).toBe("Manual Review");
  const sale = priceInspection(inspection, { ...request, market });
  expect(sale.valuation).toMatchObject({
    amount: 40,
    source: "Sale",
    confidence: "Supported",
  });
  expect(sale.value.decision.verdict).toBe("Sell");
  const { stateKey } = await import("../src/valuationState");
  for (const program of active.actions.filter(
    (p) => p.id === regal.id || p.id === "action:second",
  ))
    program.coverage = { ids: input.tiers.map((t) => t.id), source: "review" };
  input.tiers.forEach((t) => {
    t.bounds = t.bounds.map(([lo]) => [lo, lo]);
  });
  const block = (type: string) =>
    stateKey(
      {
        ...inspection.scan,
        mods: [
          ...inspection.scan.mods,
          { ...inspection.scan.mods[0]!, type, instance: 100 },
        ],
      },
      view,
    );
  expect(block("Implicit")).not.toBe(block("Rune"));
  const sales = input.tiers.map((tier, i) => ({
    state: stateKey(inspection.scan, view, { tier, rarity: "Rare" })!,
    type: "Sale" as const,
    at: 100,
    currency: "Ex",
    converted: i ? 10 : 130,
    original: i ? 10 : 130,
  }));
  const auto = priceInspection(inspection, {
    ...request,
    market: { ...market, sales },
  });
  expect(auto.value.decision.verdict).toBe("Craft");
  const first = active.actions.find((p) => p.id === regal.id)!;
  const recovery = {
    ...first,
    id: "action:recover",
    from: "Rare",
    to: "Rare",
    coverage: { ids: [input.tiers[0]!.id], source: "review" },
  };
  const original = input.tiers[1]!.group;
  input.tiers[1]!.group = "recovery-test";
  active.actions.push(recovery);
  first.coverage!.follow = { tier: input.tiers[1]!.id, action: recovery.id };
  const { continuation } = await import("../src/valuationState");
  const child = continuation(view, first, input.tiers[1]!)!;
  const recovered = stateKey(inspection.scan, child, {
    tier: input.tiers[0]!,
    rarity: "Rare",
  })!;
  const withRecovery = {
    ...market,
    sales: [
      ...sales,
      { ...sales[0]!, state: recovered, converted: 90, original: 90 },
    ],
  };
  const planned = priceInspection(inspection, {
    ...request,
    market: withRecovery,
  });
  // 75% * 130 + 25% * 90 = 120. Spend 10 + 25% * 10.
  expect(planned.economics.find((x) => x.id === regal.id)?.stats).toMatchObject(
    { end: 120, spend: 12.5, max: 20, profit: 67.5, loss: 0 },
  );
  expect(
    priceInspection(inspection, { ...request, market: { ...market, sales } })
      .value.decision.verdict,
  ).toBe("Manual Review");
  const restricted = priceInspection(inspection, {
    ...request,
    profiles: { ...initial, Balanced: { investment: 10 } },
    market: withRecovery,
  });
  expect(
    restricted.economics.find((x) => x.id === regal.id)?.stats?.profit,
  ).toBe(50);
  expect(restricted.workflow.recoveries).toEqual([]);
  const { inspectionCard } = await import("../packages/framework");
  const card = JSON.parse(
    JSON.stringify(inspectionCard(planned)),
  ) as ReturnType<typeof inspectionCard>;
  expect(card.plans.find((p) => p.id === regal.id)?.recovery?.tier).toBe(
    input.tiers[1]!.id,
  );
  expect(card).not.toHaveProperty("rollView");
  expect(planned.workflow.recoveries).toEqual([
    { first: regal.id, follow: recovery.id },
  ]);
  active.actions.pop();
  delete first.coverage!.follow;
  input.tiers[1]!.group = original;
  const variable = input.tiers[0]!,
    before = variable.bounds;
  variable.bounds = [[1, 10]];
  const rangeKey = stateKey(
    inspection.scan,
    view,
    { tier: variable, rarity: "Rare" },
    true,
  )!;
  const bounded = priceInspection(inspection, {
    ...request,
    market: {
      ...market,
      sales,
      bounds: [
        {
          context: inspection.context.key,
          state: rangeKey,
          currencyId: "ex",
          source: "review",
          at: 100,
          confirmed: true,
          kind: "range",
          low: 60,
          high: 130,
        },
      ],
    },
  });
  expect(bounded.workflow.intervals[0]?.range).toMatchObject({
    low: 60,
    high: 130,
  });
  expect(bounded.value.decision.verdict).toBe("Manual Review");
  variable.bounds = before;
  const expiring = {
    ...market,
    sales,
    ledger: {
      ...ledger,
      provider: {
        league: ledger.league,
        patch: ledger.patch,
        at: 100,
        expiresAt: 110,
        pairs: [],
      },
    },
  };
  expect(
    priceInspection(inspection, { ...request, market: expiring }).expiry,
  ).toBe(110);

  expect(
    priceInspection(inspection, {
      ...request,
      profiles: { ...initial, active: "Conservative" },
      market: { ...market, sales },
    }).value.decision.verdict,
  ).not.toBe("Craft");
  expect(auto.economics.map((r) => r.stats?.profit).sort()).toEqual([40, 50]);
  expect(
    priceInspection(inspection, {
      ...request,
      market: { ...market, sales: sales.slice(1) },
    }).value.decision.verdict,
  ).toBe("Manual Review");
  const outcomes = legalPrograms(view)
    .filter((a) => [regal.id, "action:second"].includes(a.program.id))
    .map(({ program, pool }) => ({
      actionId: program.id,
      context: inspection.context.key,
      item: inspection.scan.itemText,
      at: 100,
      model: {
        ...env.scope,
        revision: "first",
        category: input.category,
        base: input.base,
        level: input.level,
        action: pool.action,
        variant: pool.variant,
        complete: true,
        source: "fixture",
        selection: "flat" as const,
        ids: input.tiers.map((t) => t.id),
      },
      values: Object.fromEntries(
        input.tiers.map((t, i) => [
          t.id,
          { currencyId: "ex", amount: i ? 10 : 130 },
        ]),
      ),
    }));
  const priced = priceInspection(inspection, { ...request, market, outcomes });
  expect(priced.economics.map((r) => r.stats?.profit).sort()).toEqual([40, 50]);
  expect(priced.economics.find((r) => r.id === regal.id)?.stats).toMatchObject({
    end: 100,
    spend: 10,
    roi: 500,
    loss: 25,
    profit: 50,
  });
  expect(priced.value.decision.verdict).toBe("Craft");
  const invalid = priceInspection(inspection, {
    ...request,
    now: 101,
    outcomes,
    market: {
      ...market,
      items: [
        ...market.items,
        {
          ...market.items[1]!,
          at: 101,
          conversion: fx.quote(1, "unknown", "ex", 101),
        },
      ],
    },
  });
  expect(invalid.candidate.decision.verdict).toBe("Manual Review");
  expect(invalid.valuation.reason).toBe("Unreliable sale conversion");
  outcomes[0]!.values = {};
  expect(
    priceInspection(inspection, { ...request, market, outcomes }).value.decision
      .verdict,
  ).toBe("Manual Review");
  outcomes[1]!.model.complete = false;
  expect(
    priceInspection(inspection, {
      ...request,
      market,
      outcomes,
    }).economics.every((r) => !r.stats),
  ).toBe(true);
});

it("returns the same scoped ranking and vetoes with replaceable local evidence", async () => {
  const { runInspection } = await import("../src/framework");
  const a = await runInspection(route.pair, env, request, () =>
    Promise.resolve(request.market),
  );
  const b = await runInspection(route.pair, env, request, () =>
    Promise.resolve(structuredClone(request.market)),
  );
  if (a.status !== "Item" || b.status !== "Item") throw Error("fixture");
  expect(a.result.workflow).toEqual(b.result.workflow);
  expect(a.result.workflow.rankings.length).toBeGreaterThan(0);
  expect(a.result.workflow.decision).toEqual(a.result.candidate.decision);
});
