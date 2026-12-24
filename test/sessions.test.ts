import { release, resolveContext } from "../src/gameContext";
import { it, expect } from "vitest";
import {
  paymentRates,
  validSession,
  start,
  apply,
  balance,
  suggest,
  stage,
  makeSnapshot,
} from "../src/sessions";
import { route, spanBoots } from "./item-samples";
import { catalogue } from "../src/definitions";
import { parseItem } from "../src/parser";
import { analyse } from "../src/catalogue";
import { guide } from "../src/strategies";
import { presets } from "../src/financial";
import { legacyUnits } from "../src/currencyDefaults";
import type { Ledger } from "../src/currencyService";
it("limits indicative exchange costs to the session scope and last day", () => {
  const now = Date.now(),
    ex = legacyUnits.reference,
    pending = stage(start(first), fast);
  const l: Ledger = {
    league: "Test",
    patch: "0.5.5",
    account: ex,
    names: { Ex: ex, Aug: "aug" },
    labels: {},
    manual: [],
    provider: {
      league: "Test",
      patch: "0.5.5",
      at: now - 5 * 3600000,
      pairs: [["aug", ex, 33452, 11625]],
    },
  };
  expect(paymentRates(pending, l, now).aug?.price).toBeCloseTo(11625 / 33452);
  expect(
    paymentRates(pending, { ...l, league: "other" }, now).aug,
  ).toBeUndefined();
  expect(paymentRates(pending, l, now + 86400000).aug).toBeUndefined();
});
function snap(text: string) {
  const item = parseItem(text);
  if (item.status !== "Item") throw Error();
  return makeSnapshot(
    item,
    guide(
      item,
      analyse(item, catalogue),
      resolveContext(release, release, "fixture", item),
    ),
    { league: "Test", patch: "0.5.5", unit: "Ex" },
    presets.Balanced,
    {
      estimate: { price: 10, currency: "Ex", at: 1 },
      decision: { verdict: "Manual Review", reason: "test" },
    },
    10,
  );
}
const first = snap(route.start),
  fast = snap(route.fast),
  pair = snap(route.pair);
const confirm = {
  op: "confirm",
  currency: "Orb of Transmutation",
  quantity: 1,
  cost: 5,
} as const;
it("records transitions once, corrects total cost and keeps the original evidence", () => {
  const s = start(first);
  expect(stage(s, first)).toBe(s);
  const pending = stage(s, fast);
  expect(pending.current).toEqual(first);
  expect(suggest(pending)?.currency).toBe(confirm.currency);
  const paid = apply(pending, confirm);
  expect(() => apply(paid, confirm)).toThrow();
  expect(balance(paid)).toEqual({ spent: 5, remaining: 145 });
  const fixed = apply(paid, { op: "correct", step: 1, cost: 2 });
  expect(fixed.events[0]?.cost).toBe(5);
  expect(balance(fixed)).toEqual({ spent: 2, remaining: 148 });
  expect(stage(fixed, fast)).toBe(fixed);
  const augmented = apply(stage(fixed, pair), {
    ...confirm,
    currency: "Greater Orb of Augmentation",
    cost: null,
  });
  expect(balance(augmented).remaining).toBeNull();
  expect(augmented.events.at(-1)?.deviation).toBe(true);
  for (const [text, outcome] of [
    [route.hit, "success"],
    [route.miss, "partial"],
  ]) {
    const result = apply(stage(augmented, snap(text!)), {
      ...confirm,
      currency: "Regal Orb",
    });
    expect(result.events.at(-1)?.outcome).toBe(outcome);
    const closed = apply(result, { op: "stop", reason: "Sold" });
    expect(closed.closed).toBe("Sold");
    expect(closed.events.at(-1)?.kind).toBe("stop");
    expect(() => apply(closed, confirm)).toThrow();
  }
});
it("isolates replacements and gaps, records misses and never spends on a scan", () => {
  const s = start(first);
  expect(apply(stage(s, snap(route.weak)), confirm).events[0]?.outcome).toBe(
    "failure",
  );
  const other = stage(s, snap(spanBoots));
  expect(() => apply(other, confirm)).toThrow();
  expect(other).toBe(s);
  const skipped = stage(s, pair);
  expect(() => apply(skipped, confirm)).toThrow();
  const reconciled = apply(skipped, {
    op: "gap",
    reason: "Two attempts",
    cost: 6,
  });
  expect(reconciled.events[0]?.kind).toBe("gap");
  expect(balance(reconciled).remaining).toBe(144);
  expect(reconciled.current).toEqual(pair);
});
it("does not infer actions from retired financial recommendations", () => {
  const before = {
    ...pair,
    decision: {
      verdict: "Craft" as const,
      reason: "Best",
      action: "Greater Essence of the Body",
    },
  };
  expect(suggest(stage(start(before), snap(route.hit)))).toBeNull();
  const high = route.hit
    .replace("Robust", "Rotund")
    .replace("90(80-99)", "110(100-119)");
  expect(suggest(stage(start(before), snap(high)))).toBeNull();
});
it("keeps historical spending and scope without suggesting a stale action", () => {
  const pending = stage(start(first), fast);
  expect(suggest(pending, "new-revision")).toBeNull();
  const paid = apply(pending, { ...confirm, explicit: true }, "new-revision");
  expect(paid.events[0]?.before.scope).toEqual({
    league: "Test",
    patch: "0.5.5",
    unit: "Ex",
  });
  expect(paid.events[0]?.cost).toBe(5);
});
it("does not mix test and live scans or replace unresolved steps", () => {
  const pending = stage(start(first), { ...fast, source: "paste" });
  expect(pending.pending).toBeNull();
  const changed = stage(pending, fast);
  expect(stage(changed, pair)).toBe(changed);
  expect(() => apply(pending, { ...confirm, explicit: true })).toThrow();
  const skipped = stage(start(first), pair);
  const unverified = apply(skipped, {
    ...confirm,
    explicit: true,
    currency: "Other / unknown",
    cost: null,
  });
  expect(unverified.events[0]?.outcome).toEqual("unknown");
  expect(balance(unverified).remaining).toBeNull();
});

it("archives only confirmed steps when resetting a pending craft", () => {
  const confirmed = apply(stage(start(first), fast), confirm);
  const reset = apply(stage(confirmed, pair), { op: "reset" });
  expect(reset.pending).toBeNull();
  expect(reset.current).toEqual(fast);
  expect(reset.closed).toBeTruthy();
  expect(reset.events.map((e) => e.kind)).toEqual(["attempt", "stop"]);
  expect(balance(reset)).toEqual(balance(confirmed));
});
it("records an omen and rib as one paid attempt", () => {
  const pending = stage(start(first), fast);
  const combined = {
    ...confirm,
    currency: "Omen of Sinistral Necromancy",
    additional: ["Preserved Rib"],
    explicit: true,
  };
  const s = apply(pending, combined);
  expect(s.events[0]?.additional).toEqual(["Preserved Rib"]);
  expect(balance(s).spent).toBe(5);
  expect(s.events[0]?.outcome).toBe("unknown");
  expect(() => apply(pending, { ...combined, additional: ["fake"] })).toThrow();
});
import { sessionTotal } from "../src/sessions";
it("totals tag quantities and rejects invalid secondary counts", () => {
  const names = ["Preserved Rib", "Omen of Sinistral Necromancy"];
  expect(sessionTotal(names, 2, { [names[0]!]: 3, [names[1]!]: 5 }, [3])).toBe(
    21,
  );
  expect(sessionTotal(names, 2, {}, [3])).toBeNull();
  expect(() =>
    apply(stage(start(first), fast), {
      ...confirm,
      explicit: true,
      additional: ["Preserved Rib"],
      additionalQuantities: [-1],
    }),
  ).toThrow();
});
import { trail } from "./item-samples";
import { sessionInfo, receipt } from "../packages/framework";
import { revealSide, echoName } from "../src/sessions";
it.each(["Prefix", "Suffix"])(
  "recognises a %s reveal and distinguishes free from unpriced Echo",
  (side) => {
    const after = trail.replace("Desecrated Suffix", "Desecrated " + side);
    const before =
      after.slice(0, after.lastIndexOf("{ Desecrated")) + "Desecrated " + side;
    const pending = stage(start(snap(before)), snap(after));
    expect(revealSide(pending)).toBe(side);
    expect(sessionInfo(pending)?.reveal).toBe(side);
    const free = apply(pending, { op: "reveal", echo: false, cost: 0 });
    expect(balance(free)).toEqual({ spent: 0, remaining: 150 });
    expect(free.events[0]).toMatchObject({
      currency: null,
      outcome: "revealed",
      cost: 0,
    });
    const paid = apply(pending, { op: "reveal", echo: true, cost: 7 });
    expect(receipt(paid).events[0]?.action).toContain(echoName);
    expect(receipt(free).events[0]?.action).toContain("Reveal desecrated");
    expect(paid.events[0]).toMatchObject({
      currency: echoName,
      quantity: 1,
      cost: 7,
    });
    expect(
      balance(apply(pending, { op: "reveal", echo: true, cost: null }))
        .remaining,
    ).toBeNull();
    expect(() =>
      apply(pending, { op: "reveal", echo: false, cost: 7 }),
    ).toThrow();
    expect(
      revealSide(
        stage(start(snap(before)), snap(after.replace("19.3(", "19.4("))),
      ),
    ).toBeNull();
  },
);
import { sessionRates, stepChanges, recordedCosts } from "../src/sessions";
it("maps trusted quotes by resource ID and separates indicative replacement costs", () => {
  const { rates, indicative } = sessionRates({}, [
    {
      id: "Metadata/Items/Currency/OmenOnExaltAddTwoMods",
      name: "raw",
      confidence: "Supported",
      price: 7,
    },
    {
      id: "Metadata/Items/Currency/AbyssalBenchTicketArmour",
      name: "raw",
      confidence: "Conflict",
      price: 14,
    },
  ]);
  expect(rates["Omen of Greater Exaltation"]).toBe(7);
  expect(rates["Preserved Rib"]).toBeUndefined();
  expect(indicative["Preserved Rib"]).toBe(14);
  const s = apply(stage(start(first), fast), { ...confirm, cost: null });
  expect(stepChanges(s.events[0]!).join(" ")).toContain("Movement Speed");
  expect(recordedCosts(s).get(1)).toBeNull();
  expect(
    recordedCosts(apply(s, { op: "correct", step: 1, cost: 5 })).get(1),
  ).toBe(5);
});
import { effectiveSteps, sessionRows } from "../src/sessions";
it("revises closed craft inputs without rewriting scans, closing reason or original charges", () => {
  const original = apply(stage(start(first), fast), confirm);
  const closed = apply(original, { op: "stop", reason: "Finished" });
  const action = {
    ...confirm,
    currency: "Greater Orb of Augmentation",
    explicit: true,
    cost: null,
  };
  const edited = apply(closed, { op: "edit", step: 1, action });
  expect(edited.closed).toBe("Finished");
  expect(edited.current).toBe(closed.current);
  expect(edited.events[0]).toEqual(original.events[0]);
  expect(balance(edited).remaining).toBeNull();
  expect(effectiveSteps(edited)[0]?.currency).toBe(action.currency);
  const corrected = apply(edited, {
    op: "edit",
    step: 1,
    action: {
      ...action,
      currency: "Omen of Sinistral Necromancy",
      additional: ["Preserved Rib"],
      cost: 17,
    },
  });
  expect(balance(corrected).spent).toBe(17);
  expect(effectiveSteps(corrected)[0]?.additional).toEqual(["Preserved Rib"]);
  expect(sessionRows(corrected).map((r) => r.state.revision)).toEqual([
    corrected.revision,
    corrected.revision,
  ]);
  expect(() => apply(closed, { op: "edit", step: 2, action })).toThrow();
  expect(() =>
    apply(closed, {
      op: "edit",
      step: 1,
      action: { ...action, currency: "Fake" },
    }),
  ).toThrow();
});
it("retains approximate spending until a cost is corrected", () => {
  const s = apply(stage(start(first), fast), { ...confirm, estimated: true });
  expect(balance(s)).toMatchObject({ spent: 5, estimated: true });
  expect(effectiveSteps(s)[0]?.estimated).toBe(true);
  const revised = apply(s, { op: "correct", step: 1, cost: 7 });
  expect(balance(revised)).toEqual({ spent: 7, remaining: 143 });
  expect(effectiveSteps(revised)[0]?.estimated).toBe(false);
});
import { estimatedSpend } from "../src/sessions";
it("prices missing history for display without changing recorded spend", () => {
  const s = apply(stage(start(first), fast), { ...confirm, cost: null });
  expect(estimatedSpend(s, {})).toBeNull();
  expect(estimatedSpend(s, { [confirm.currency]: 3 })).toBe(3);
  expect(balance(s).remaining).toBeNull();
});
import { observations, routeBudget } from "../src/craftEvidence";
it("uses only confirmed single-roll observations and blocks mismatched spend", () => {
  const pending = stage(start(first), fast);
  expect(routeBudget(pending, fast)).toBeNull();
  expect(observations(pending)).toHaveLength(0);
  const s = apply(pending, confirm);
  expect(routeBudget(s, fast)).toBe(145);
  expect(routeBudget(s, pair)).toBeNull();
  expect(observations(s)).toHaveLength(1);
  expect(
    observations(apply(pending, { ...confirm, quantity: 2 })),
  ).toHaveLength(0);
  expect(
    observations(
      apply(stage(start(first), pair), { ...confirm, explicit: true }),
    ),
  ).toHaveLength(0);
});
it("recomputes evidence after edits without duplicating observations", () => {
  const s = apply(stage(start(first), fast), confirm);
  const edited = apply(s, {
    op: "edit",
    step: 1,
    action: {
      ...confirm,
      currency: "Greater Orb of Transmutation",
      explicit: true,
    },
  });
  expect(observations(edited)).toHaveLength(1);
  expect(observations(edited)[0]?.currency).toBe(
    "Greater Orb of Transmutation",
  );
  expect(observations(edited)[0]?.id).toBe(observations(s)[0]?.id);
  expect(
    observations(
      apply(s, {
        op: "edit",
        step: 1,
        action: { op: "gap", reason: "Missed scan", cost: null },
      }),
    ),
  ).toEqual([]);
});
it("keeps the previous craft archived when starting another", () => {
  const old = apply(apply(stage(start(first), fast), confirm), {
    op: "stop",
    reason: "Finished",
  });
  const next = start(pair);
  const db = new Map(
    [...sessionRows(old), ...sessionRows(next)].map((r) => [r.id, r.state]),
  );
  expect(db.get(old.id)).toEqual(old);
  expect(db.get("workbench:1")).toEqual(next);
});
it("ties a profit target to a single confirmed session", () => {
  const target = { label: "Hybrid", group: "IncreasedLife" };
  const pinned = apply(start(first), { op: "target", target });
  const pending = stage(pinned, fast);
  expect(() => apply(pending, { op: "target", target: null })).toThrow();
  const confirmed = apply(pending, confirm);
  expect(confirmed.target).toEqual(target);
  expect(confirmed.events).toHaveLength(1);
  expect(apply(confirmed, { op: "target", target: null }).target).toBeNull();
  expect(start(first).target).toBeUndefined();
});

it("preserves route selection through session serialization until explicit release", () => {
  const pinned = apply(start(pair), { op: "route", pin: "branch" });
  const loaded = JSON.parse(JSON.stringify(pinned)) as unknown;
  if (!validSession(loaded)) throw Error("invalid saved pin");
  expect(loaded.routePin).toBe("branch");
  expect(apply(loaded, { op: "route", pin: null }).routePin).toBeNull();
});

it("keeps historical spending in its original account when rates or units change", () => {
  const account = (s: typeof first, accounting: string) => ({
    ...s,
    scope: { ...s.scope, accounting },
  });
  const prior = apply(stage(start(first), fast), confirm);
  expect(prior.events[0]?.payment).toEqual({
    amount: 5,
    currencyId: "Metadata/Items/Currency/CurrencyAddModToRare",
  });
  const paid = apply(
    stage(start(account(first, "moon")), account(fast, "moon")),
    confirm,
  );
  expect(paid.events[0]?.payment).toEqual({ amount: 5, currencyId: "moon" });
  expect(stage(paid, account(pair, "dust"))).toBe(paid);
  expect(balance(structuredClone(paid))).toEqual({
    spent: 5,
    remaining: 145,
  });
});
