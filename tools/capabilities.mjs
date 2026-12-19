import assert from "node:assert/strict";
import {
  bindProvider,
  exchange,
  convert,
  simulate,
  evaluateBuilds,
  valueMarket,
} from "@savant/runtime";
const scope = { league: "L", patch: "3", manifest: "r", revision: "v" },
  now = Date.now();
const rates = {
  ...scope,
  source: "one",
  at: now,
  expiresAt: now + 3600000,
  pairs: [
    ["a", "b", 100, 200],
    ["b", "c", 100, 300],
  ],
};
const query = {
  scope,
  from: "a",
  to: "c",
  units: ["a", "b", "c"],
  amount: 10,
  now,
};
let reads = 0,
  closes = 0;
const sources = ["one", "two"].map((id) =>
  exchange(scope, {
    id,
    async read() {
      reads++;
      return { ...rates, source: id };
    },
    async close() {
      closes++;
    },
  }),
);
assert.equal(reads, 0);
for (const source of sources) await source.refresh();
assert.equal(sources[0].quote(query).amount, 60);
assert.equal(sources[1].quote(query).source, "two");
assert.equal(convert({ ...query, fee: 0.1 }, rates).amount, 54);
assert.equal(
  convert({ ...query, from: "c", to: "a", amount: 60 }, rates).amount,
  10,
);
assert.equal(convert({ ...query, to: "absent" }, rates).amount, null);
assert.equal(convert({ ...query, now: rates.expiresAt }, rates).trusted, false);
assert.throws(() => convert(query, { ...rates, patch: "4" }));
assert.throws(() => convert(query, { ...rates, pairs: [["a", "b", -1, 3]] }));
await assert.rejects(sources[1].refresh());
await Promise.all([sources[0].close(), sources[0].close()]);
assert.equal(closes, 1);
assert.equal(sources[1].quote(query).amount, 60);
await sources[1].close();
let finish;
const slow = exchange(scope, {
  id: "one",
  read: () =>
    new Promise((resolve) => {
      finish = resolve;
    }),
});
const pending = slow.refresh();
await slow.close();
finish(rates);
await assert.rejects(pending);
const item = {
  rarity: "Tempered",
  category: "Relics",
  tags: [],
  level: 1,
  containers: [
    { id: "glyph", groups: ["Sun", "Rain"], installed: [], limit: 1 },
    { id: "other", groups: ["Wind"], installed: [], limit: 1 },
  ],
};
const action = {
  id: "inscribe",
  name: "Inscribe",
  costs: ["a", "a"],
  from: item.rarity,
  conditions: { categories: [], tags: [], level: 1 },
  effects: [{ op: "place", version: 2, value: "glyph" }],
};
const run = (i, a = action) => simulate(i, a, { a: 3 }, { Sun: 1, Rain: 3 });
const result = run(item);
assert.deepEqual(
  result.outcomes.map((x) => x.mass),
  [0.25, 0.75],
);
assert.equal(result.cost, 6);
assert.equal(run(result.outcomes[0].item).eligible, false);
assert.equal(simulate(item, action, {}, {}).outcomes[0].mass, null);
assert.throws(() =>
  run(item, {
    ...action,
    effects: [{ op: "place", version: 3, value: "glyph" }],
  }),
);
const hosted = [];
const bridge = bindProvider(
  scope,
  { id: "one", read: async () => rates },
  {
    supply: async (token, x) => {
      hosted.push([token, x.source]);
      return { ok: token === 7 };
    },
  },
  0,
);
await bridge.refresh(7);
await assert.rejects(bridge.refresh(6));
await bridge.close();
await assert.rejects(bridge.refresh(7));
assert.deepEqual(hosted, [
  [7, "one"],
  [6, "one"],
]);
const tiered = {
  ...item,
  tiers: {
    Sun: { level: 1, side: "Prefix" },
    Rain: { level: 2, side: "Prefix" },
    Wind: { level: 1, side: "Suffix" },
  },
};
const bounded = {
  ...action,
  effects: [{ op: "ceiling", value: 1 }, ...action.effects],
};
assert.deepEqual(
  run(tiered, bounded).outcomes.map((x) => [x.group, x.mass]),
  [["Sun", 1]],
);
assert.equal(run(item, bounded).eligible, false);
const uncertain = run(
  { ...tiered, level: 2 },
  {
    ...action,
    effects: [
      { op: "side", value: "Prefix" },
      { op: "add", value: 2 },
    ],
  },
);
assert.deepEqual(
  uncertain.outcomes.map((x) => [x.group, x.mass]),
  [["Rain", null]],
);
const occupied = structuredClone(item);
occupied.containers[0].installed = ["Sun"];
occupied.containers[1].installed = ["Wind"];
const removal = {
  ...action,
  effects: [
    { op: "protect", value: "Sun" },
    { op: "remove", value: "any" },
  ],
};
const ranges = run(
  {
    ...occupied,
    rolls: {
      Sun: { value: 5, range: [1, 9] },
      Wind: { value: 6, range: [2, 8] },
    },
  },
  { ...removal, effects: [removal.effects[0], { op: "reroll", value: "any" }] },
);
assert.deepEqual(
  ranges.outcomes.map((x) => [
    x.item.rolls.Sun.value,
    x.item.rolls.Wind.value,
    x.mass,
  ]),
  [
    [5, 2, null],
    [5, 8, null],
  ],
);
const loss = run(occupied, removal);
assert.deepEqual(
  loss.outcomes.map((x) => [x.group, x.mass]),
  [["Wind", null]],
);
assert.equal(loss.cost, 6);
assert.equal(occupied.containers[1].installed.length, 1);
assert.equal(
  run({ ...occupied, protectedGroups: ["Wind"] }, removal).eligible,
  false,
);
const sale = {
    id: "s",
    kind: "sale",
    unit: "a",
    at: now - 10,
    value: 50,
    source: "player",
  },
  ask = { ...sale, id: "listing", kind: "ask", value: 400 };
const estimate = (rows, p = "gross") => valueMarket(rows, "a", now, p, 0.1);
assert.equal(estimate([ask]).amount, null);
assert.equal(estimate([sale, ask]).amount, 50);
assert.equal(estimate([sale, ask], "net").amount, 45);
assert.equal(estimate([{ ...sale, at: now - 3600001 }]).amount, null);
const update = { ...sale, id: "next", value: 60, at: now };
assert.equal(estimate([sale, update]).amount, null);
assert.equal(estimate([sale, { ...update, corrects: "s" }]).amount, 60);
const build = {
  id: "B",
  stage: "end",
  budget: 10,
  state: "nerfed",
  factor: 0.5,
  goals: [{ alternatives: ["Sun", "Rain"], weight: 12 }],
};
const fit = (popularity, stage = "end", budget = 10) =>
  evaluateBuilds(
    scope,
    stage,
    budget,
    ["Rain"],
    [build, { ...build, id: "old", state: "ignored" }],
    [
      {
        ...scope,
        id: "B",
        at: now,
        source: "sample",
        confidence: 0.8,
        popularity,
      },
    ],
    now,
  );
assert.equal(fit(1).length, 1);
assert.equal(fit(1)[0].score, 6);
assert.equal(fit(0)[0].score, 6);
assert.equal(fit(1, "early").length, 0);
assert.equal(fit(1, "end", 9).length, 0);
assert.equal(estimate([sale]).amount, 50);
console.log("PASS independent capabilities");

assert.equal(estimate([sale], () => null).amount, null);
assert.equal(estimate([sale, ask], (sales) => sales[0].value - 3).amount, 47);
assert.throws(() => estimate([sale], () => NaN));
assert.equal(estimate([ask], () => 99).amount, null);
