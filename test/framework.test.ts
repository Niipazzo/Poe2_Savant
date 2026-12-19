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
import { route } from "./item-samples";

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
