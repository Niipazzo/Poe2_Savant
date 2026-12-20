import { simulateDetailed } from "../packages/adapters/capabilities";
import { guidanceActions, actionPool } from "../src/actionPools";
import { guide } from "../src/strategies";
import { analyse } from "../src/catalogue";
import { resolveContext } from "../src/gameContext";
import { preview, previewActions } from "../src/preview";
import { it, expect } from "vitest";
import { seed, resolveKnowledge, facts } from "../src/knowledge";
import { catalogue } from "../src/definitions";
import { reference, resolvePool } from "../src/pools";
import { names } from "../src/exchangeCatalogue";
import { parseItem } from "../src/parser";
import { route } from "./item-samples";
import { release } from "../src/gameContext";
import { choices, expand, startTree } from "../src/simulation";
import { discover } from "../src/routes";
import { techniques } from "../src/techniques";
import { plans } from "../src/returnPlans";
import { operations, type OperationRegistry } from "../src/actionPrograms";
import { readFileSync } from "node:fs";
it("resolves surviving variants before checking exclusions", () => {
  const removed = ["action:chaos"];
  const perfect = base.find((r) => r.id === "action:chaos:Perfect");
  if (perfect?.kind !== "action") throw Error();
  const prices = { [perfect.costs[0]!]: 2 };
  const run = (
    id: string,
    variant: "Perfect" | "Base" = "Base",
    ids: string[] = [],
  ) =>
    simulateDetailed(
      JSON.stringify(base),
      route.hit,
      id,
      { remove: 2, variant, ids },
      prices,
      removed,
    );
  const direct = run("action:chaos:Perfect");
  expect(direct.choices).toHaveLength(5);
  expect(run("chaos", "Perfect")).toEqual(direct);
  expect(run("chaos:Perfect")).toEqual(direct);
  expect(run("chaos").choices).toEqual([]);
  const ids = [direct.choices[0]!];
  expect(run("chaos", "Perfect", ids)).toMatchObject({
    eligible: true,
    cost: 2,
    mass: null,
  });
  expect(run("chaos", "Perfect", ids)).toEqual(
    run("action:chaos:Perfect", "Base", ids),
  );
  const scan = parseItem(route.hit);
  if (scan.status !== "Item") throw Error();
  const view = { ...resolvePool([reference], scan, release), retired: removed };
  expect(previewActions(view).map((a) => a.id)).toContain("chaos:Perfect");
  expect(actionPool(view, "chaos", "Perfect")).toEqual(
    actionPool(view, "action:chaos:Perfect"),
  );
  const config = {
    view,
    prices: { "Perfect Chaos Orb": 2 },
    uncertain: [],
    goal: "IncreasedLife",
    floor: 0,
    limit: 160,
  };
  const page = expand(config, startTree(config), "action:chaos:Perfect");
  expect(page.branches.length).toBeGreaterThan(0);
  expect(page.branches).toEqual(
    expand(config, startTree(config), "chaos:Perfect").branches,
  );
});
it("keeps action identity dispatch out of the detailed engine", () => {
  for (const file of ["preview", "simulation", "actionPools", "actionPrograms"])
    expect(readFileSync("src/" + file + ".ts", "utf8")).not.toMatch(
      /alchemy|chaos/i,
    );
});
it.each([
  ["alchemy", route.start, 4],
  ["chaos", route.hit, 1],
] as const)(
  "executes a renamed and repriced %s independently of its old display name",
  (key, scan, count) => {
    const rows = structuredClone(base);
    const old = rows.find((x) => x.id === "action:" + key);
    if (old?.kind !== "action") throw Error("Missing reviewed action");
    const other = { ...action, id: "action:other", name: old.name };
    for (const row of rows)
      if (row.kind === "recipe")
        for (const step of row.steps)
          for (const alt of step.alternatives)
            if (alt.action === old.id) alt.action = "action:revised";
    old.id = "action:revised";
    old.name = "Revised";
    old.costs = [token.id, token.id];
    const body = JSON.stringify([...rows, token, other]);
    const ids: string[] = [];
    const run = (
      removed: string[] = [],
      variant: "Base" | "Perfect" = "Base",
    ) =>
      simulateDetailed(
        body,
        scan,
        old.id,
        { ids, remove: 0, variant },
        { [token.id]: 3 },
        removed,
      );
    for (let i = 0; i < count; i++) ids.push(run().choices[0]!);
    expect(run()).toMatchObject({ eligible: true, cost: 6, rarity: "Rare" });
    const active = resolveKnowledge(
      facts.parse(JSON.parse(body)),
      new Set(),
      reference,
      "test",
    );
    const equipment = parseItem(scan, active.acquisition);
    if (equipment.status !== "Item") throw Error();
    const config = {
      view: {
        ...resolvePool([active.pool], equipment, release),
        actions: active.actions,
      },
      prices: { [token.name]: 3 },
      limit: 4,
      uncertain: [],
      goal: "unreachable",
      floor: 0,
    };
    const expanded = expand(config, startTree(config), old.id);
    expect(
      expanded.branches.some(
        (b) =>
          b.state.spent === 6 &&
          b.state.stop === run().stop &&
          b.state.installed.map((t) => t.id).join() === run().after.join(),
      ),
    ).toBe(true);
    expect(run([], "Perfect").eligible).toBe(false);
    expect(run([old.id]).eligible).toBe(false);
    expect(run([old.sequence!.follow]).eligible).toBe(false);
    const invalid = structuredClone(old);
    invalid.sequence!.follow = "action:other";
    expect(() =>
      resolveKnowledge(
        facts.parse([
          ...rows.filter((r) => r.id !== old.id),
          invalid,
          token,
          other,
        ]),
        new Set(),
        reference,
        "invalid",
      ),
    ).toThrow(/follow-up/);
    expect(simulateDetailed(body, scan, key, {}, {}).choices).toEqual([]);
    expect(
      simulateDetailed(body, route.start, other.id, {}, {}).choices.length,
    ).toBeGreaterThan(0);
  },
);
const item = parseItem(route.start);
if (item.status !== "Item") throw Error();
const base = seed(catalogue, reference, names);
const token = {
  kind: "currency",
  id: "fixture:token",
  name: "Dawn Dust",
  requires: [],
};
const action = {
  kind: "action",
  id: "action:dawn",
  name: "Dawn Rite",
  from: "Normal",
  requires: [],
  costs: [token.id, token.id],
  conditions: { level: 1, categories: ["Boots"], tags: ["boots"] },
  effects: [
    { op: "rarity", value: "Magic" },
    { op: "add", value: 0 },
  ],
};
function setup(
  removed: string[] = [],
  row = action,
  registry: OperationRegistry = operations,
) {
  if (item.status !== "Item") throw Error();
  const active = resolveKnowledge(
    facts.parse([...base, token, row]),
    new Set(removed),
    reference,
    "test",
    registry,
  );
  const view = {
    ...resolvePool([active.pool], item, release),
    actions: active.actions,
  };
  const c = {
    view,
    prices: { "Dawn Dust": 3 },
    uncertain: [],
    goal: "MovementVelocity",
    floor: 0,
    limit: 80,
  };
  const s = startTree(c);
  const advice = techniques(item, view, {
    costs: c.prices,
    quotes: [],
    staleCosts: [],
    stale: false,
  });
  return { c, s, advice };
}
it("composes a priced action from reviewed data and removes it across consumers", () => {
  const { c, s, advice } = setup();
  expect(advice.rows.find((r) => r.name === action.name)?.cost).toBe(6);
  expect(plans(c.view).some((p) => p.name === action.name)).toBe(true);
  const page = expand(c, s, action.id);
  expect(
    preview(c.view, action.id)
      .choices.map((t) => t.id)
      .sort(),
  ).toEqual(page.branches.map((b) => b.state.installed.at(-1)?.id).sort());
  expect(page.action?.cost).toBe(6);
  expect(page.branches[0]?.state).toMatchObject({
    spent: 6,
    rarity: "Magic",
    mass: null,
  });
  expect(
    discover(c, s, 6).paths.some((p) => p.first === action.id && p.cost === 6),
  ).toBe(true);
  expect(discover(c, s, 5).paths.some((p) => p.first === action.id)).toBe(
    false,
  );
  for (const id of [action.id, token.id]) {
    const off = setup([id]);
    expect(choices(off.c, off.s).some((a) => a.id === action.id)).toBe(false);
    expect(off.advice.rows.some((r) => r.name === action.name)).toBe(false);
    expect(
      discover(off.c, off.s, 100).paths.some((p) => p.first === action.id),
    ).toBe(false);
    expect(expand(off.c, off.s, action.id).branches).toEqual([]);
  }
});
it("requires a registered operation and preserves uncertainty", () => {
  const extension = { ...action, effects: [{ op: "mystery", value: 1 }] };
  expect(() => setup([], extension)).toThrow();
  const registry = new Map(operations);
  registry.set("mystery", () => ({
    kind: "rescan",
    reason: "Inspect in game",
  }));
  const { c, s } = setup([], extension, registry);
  const result = expand(c, s, action.id);
  expect(result.branches).toMatchObject([
    {
      result: "Unknown",
      state: { mass: null, installed: [], stop: "Inspect in game" },
    },
  ]);
  expect(discover(c, s, 100).paths.some((p) => p.first === action.id)).toBe(
    false,
  );
});

it("checks class, level, dependencies and operation order before offering an action", () => {
  for (const condition of [{ level: 999 }, { categories: ["Rings"] }]) {
    const { c, s, advice } = setup([], {
      ...action,
      conditions: { ...action.conditions, ...condition },
    });
    expect(advice.rows.some((r) => r.name === action.name)).toBe(false);
    expect(expand(c, s, action.id).branches).toEqual([]);
  }
  expect(() => setup([], { ...action, costs: ["tag:boots"] })).toThrow();
  expect(() =>
    setup([], { ...action, effects: [...action.effects, ...action.effects] }),
  ).toThrow();
});
it("restricts the pool and preserves all installed affixes with a test operation", () => {
  if (item.status !== "Item") throw Error();
  const magic = parseItem(route.pair);
  if (magic.status !== "Item") throw Error();
  const registry = new Map(operations);
  registry.set("fixture-side", (value) => ({
    kind: "side",
    side: value === 1 ? "Prefix" : "Suffix",
  }));
  const row = {
    ...action,
    from: "Magic",
    effects: [
      { op: "rarity", value: "Rare" },
      { op: "fixture-side", value: 1 },
      { op: "add", value: 0 },
    ],
  };
  const active = resolveKnowledge(
    facts.parse([...base, token, row]),
    new Set(),
    reference,
    "extension",
    registry,
  );
  const view = structuredClone({
    ...resolvePool([active.pool], magic, release),
    actions: active.actions,
  });
  const c = {
    view,
    goal: "IncreasedLife",
    floor: 0,
    limit: 80,
    prices: { "Dawn Dust": 3 },
    uncertain: [],
  };
  const state = startTree(c),
    page = expand(c, state, action.id);
  expect(page.branches.length).toBeGreaterThan(0);
  for (const b of page.branches) {
    expect(b.state.installed.slice(0, -1)).toEqual(state.installed);
    expect(b.state.installed.at(-1)?.side).toBe("Prefix");
    expect(b.state.mass).toBeNull();
  }
  expect(discover(c, state, 6).paths.some((p) => p.first === action.id)).toBe(
    true,
  );
});

it("uses a reviewed replacement even when it changes the original rarity and cost", () => {
  if (item.status !== "Item") throw Error();
  const rows = base.filter((r) => r.id !== "action:regal");
  const revised = {
    ...action,
    id: "action:regal",
    effects: [
      { op: "rarity", value: "Rare" },
      { op: "add", value: 0 },
    ],
  };
  const active = resolveKnowledge(
    facts.parse([...rows, token, revised]),
    new Set(),
    reference,
    "changed",
  );
  const view = {
    ...resolvePool([active.pool], item, release),
    actions: active.actions,
  };
  const c = {
    view,
    prices: { "Dawn Dust": 3 },
    uncertain: [],
    goal: "MovementVelocity",
    floor: 0,
    limit: 80,
  };
  const context = {
    ...resolveContext(release, release, "changed", item),
    legalActions: guidanceActions(view),
  };
  const advice = guide(item, analyse(item, catalogue), context);
  expect(advice.actions.find((a) => a.id === "regal")).toMatchObject({
    name: action.name,
    from: "Normal",
    reason: null,
  });
  expect(preview(view, "regal")).toMatchObject({
    currency: action.name,
    rarity: "Rare",
  });
  expect(expand(c, startTree(c), "regal").action?.cost).toBe(6);
});

it("shares force, side and protected changes across previews, advice, search and returns", () => {
  const forced = {
    ...action,
    effects: [
      action.effects[0]!,
      { op: "side", value: "Prefix" },
      { op: "force", value: "MovementVelocity" },
    ],
  };
  const { c, s, advice } = setup([], forced);
  expect(
    preview(c.view, action.id).choices.every((t) => t.group === c.goal),
  ).toBe(true);
  expect(plans(c.view).find((p) => p.name === action.name)).toMatchObject({
    p: 1,
    inputs: ["Dawn Dust", "Dawn Dust"],
  });
  expect(advice.rows.find((a) => a.actionId === action.id)?.kind).toBe(
    "Guaranteed",
  );
  expect(
    expand(c, s, action.id).branches.every((b) => b.result === "Hit"),
  ).toBe(true);
  expect(discover(c, s, 10).paths.some((p) => p.first === action.id)).toBe(
    true,
  );
  expect(() =>
    setup([], { ...forced, effects: [{ op: "remove", value: "any" }] }),
  ).toThrow();
  expect(() =>
    setup([], {
      ...forced,
      effects: [...forced.effects, { op: "add", value: 0 }],
    }),
  ).toThrow();
});
it.each(["remove", "replace", "reroll", "catalyst"])(
  "requires an explicit stop before spending on %s",
  (op) => {
    const magic = parseItem(route.pair);
    if (magic.status !== "Item") throw Error();
    const input = resolvePool([reference], magic, release);
    const row = {
      ...action,
      from: "Magic",
      effects: [{ op, value: op === "catalyst" ? "speed" : "any" }],
    };
    const { c } = setup([], row);
    const view = { ...c.view, ...input };
    const config = { ...c, view };
    const state = startTree(config);
    const available = choices(config, state).some((a) => a.id === row.id);
    expect(available).toBe(op !== "catalyst" && op !== "replace");
    if (available) {
      expect(
        techniques(magic, view, {
          costs: c.prices,
          quotes: [],
          staleCosts: [],
          stale: false,
        }).rows.find((r) => r.actionId === row.id)?.cost,
      ).toBe(6);
      expect(
        expand(config, state, row.id).branches.every(
          (b) => b.state.stop && b.state.mass === null,
        ),
      ).toBe(true);
      expect(plans(view).some((p) => p.name === row.name)).toBe(false);
    }
  },
);

it("resolves a constrained replacement on the intermediate item and spends once", () => {
  const magic = parseItem(route.pair);
  if (magic.status !== "Item") throw Error();
  const input = resolvePool([reference], magic, release);
  const row = {
    ...action,
    from: "Magic",
    effects: [
      { op: "side", value: "Prefix" },
      { op: "remove", value: "any" },
      { op: "force", value: "IncreasedLife" },
    ],
  };
  const { c } = setup([], row);
  const view = { ...c.view, ...input };
  const config = { ...c, view };
  const remove = input.input!.installed.findIndex((t) => t.side === "Prefix");
  const p = preview(view, row.id, { remove });
  expect(p.choices.length).toBeGreaterThan(0);
  expect(p.choices.every((t) => t.group === "IncreasedLife")).toBe(true);
  expect(preview(view, row.id, { remove: 1 - remove }).used).toBe(0);
  const page = expand(config, startTree(config), row.id);
  expect(page.branches.length).toBe(p.choices.length);
  const simulateScan = (scan: string, ids: string[] = []) =>
    simulateDetailed(
      JSON.stringify([...base, token, row]),
      scan,
      row.id,
      { remove, ids },
      { [token.id]: 3 },
    );
  const options = simulateScan(route.pair);
  expect(options.removals).toEqual([remove]);
  expect(options.choices).toEqual(p.choices.map((t) => t.id));
  const projected = simulateScan(route.pair, [options.choices[0]!]);
  expect(projected.after).toEqual(
    page.branches[0]!.state.installed.map((t) => t.id),
  );
  expect(projected.stop).toBe(page.branches[0]!.state.stop);
  expect(projected.cost).toBe(6);
  expect(projected.mass).toBeNull();
  const rescan = simulateScan(route.hit);
  expect(rescan).toMatchObject({ eligible: false, removals: [], cost: null });
  const rare = parseItem(route.hit);
  if (rare.status !== "Item") throw Error();
  const updated = {
    ...config,
    view: { ...view, ...resolvePool([reference], rare, release) },
  };
  expect(expand(updated, startTree(updated), row.id).reason).toBe(
    rescan.reason,
  );
  expect(rescan.after).toEqual(startTree(updated).installed.map((t) => t.id));
  const search = discover(
    { ...config, goal: "IncreasedLife" },
    startTree(config),
    20,
  );
  expect(search.paths.find((x) => x.first === row.id)).toMatchObject({
    cost: 6,
    risk: true,
    uncertain: true,
    stop: projected.stop,
  });
  for (const b of page.branches) {
    expect(b.state.spent).toBe(6);
    expect(b.state.installed.at(-1)?.group).toBe("IncreasedLife");
    expect(b.state.stop).toBeTruthy();
    expect(b.state.mass).toBeNull();
  }
  expect(plans(view).some((p) => p.name === action.name)).toBe(false);
});

it("carries a custom rarity and asymmetric capacity through the scan and simulation", () => {
  const record = {
    kind: "class",
    id: "class:Boots",
    name: "Boots",
    grammar: "equipment",
    requires: [],
    rareSlots: 3,
    states: [
      {
        rarity: "Tempered",
        Prefix: 2,
        Suffix: 1,
        named: false,
        transitions: [],
      },
    ],
  };
  const active = resolveKnowledge(
    facts.parse([
      ...base,
      record,
      token,
      { ...action, from: "Tempered", effects: [{ op: "add", value: 0 }] },
    ]),
    new Set(),
    reference,
    "custom",
  );
  const scan = parseItem(
    route.pair.replace("Magic", "Tempered"),
    active.acquisition,
  );
  if (scan.status !== "Item") throw Error("scan");
  const view = {
    ...resolvePool([active.pool], scan, release),
    actions: active.actions,
  };
  expect(view.input?.occupied).toEqual({ Prefix: 1, Suffix: 1 });
  const p = preview(view, action.id);
  expect(p.choices.length).toBeGreaterThan(0);
  expect(p.choices.every((t) => t.side === "Prefix")).toBe(true);
  const third = {
    ...record,
    states: [
      {
        ...record.states[0]!,
        Prefix: 1,
        containers: [{ id: "extra", groups: [p.choices[0]!.group], limit: 1 }],
      },
    ],
  };
  const custom = resolveKnowledge(
    facts.parse([
      ...base,
      third,
      token,
      { ...action, from: "Tempered", effects: [{ op: "add", value: 0 }] },
    ]),
    new Set(),
    reference,
    "third",
  );
  const parsed = parseItem(
    route.pair.replace("Magic", "Tempered"),
    custom.acquisition,
  );
  if (parsed.status !== "Item") throw Error("missing container scan");
  const v = {
    ...resolvePool([custom.pool], parsed, release),
    actions: custom.actions,
  };
  const available = preview(v, action.id).choices;
  expect([...new Set(available.map((t) => t.group))]).toEqual([
    p.choices[0]!.group,
  ]);
  const config = { ...setup().c, view: v };
  const branches = expand(config, startTree(config), action.id).branches;
  for (const branch of branches) {
    const chosen = branch.state.installed.at(-1)!;
    const transition = preview(v, action.id, { ids: [chosen.id] });
    expect(branch.state.installed).toEqual(transition.after);
    expect(branch.state.used).toEqual(transition.inputs);
    expect(branch.state.spent).toBe(6);
  }
  expect(branches.length).toBe(available.length);
  const source = v.input!;
  const destination = {
    rarity: "Sealed",
    Prefix: 1,
    Suffix: 1,
    named: false,
    transitions: [],
  };
  const installedPrefix = source.installed.find((t) => t.side === "Prefix")!;
  const moved = {
    ...source,
    occupied: { Prefix: 0, Suffix: 1 },
    states: [
      {
        ...destination,
        rarity: source.rarity,
        transitions: ["Sealed"],
        containers: [{ id: "old", groups: [installedPrefix.group], limit: 1 }],
      },
      destination,
    ],
  };
  const transfer = {
    ...v,
    input: moved,
    actions: v.actions.map((p) => ({ ...p, to: "Sealed" })),
  };
  expect(preview(transfer, action.id).choices).toHaveLength(0);
  const c = { ...setup().c, view };
  const page = expand(c, startTree(c), action.id);
  expect(page.branches.length).toBeGreaterThan(0);
  expect(
    page.branches.every(
      (b) => !choices(c, b.state).some((a) => a.id === action.id),
    ),
  ).toBe(true);
  expect(
    parseItem(route.pair.replace("Magic", "Other"), active.acquisition).status,
  ).toBe("Unsupported");
});

it("requires a declared transition to leave a standard state for a custom rarity", async () => {
  const { permits } = await import("../src/identities");
  const state = {
    rarity: "Rare",
    Prefix: 3,
    Suffix: 3,
    named: true,
    transitions: ["Tempered"],
  };
  expect(
    permits({ category: "Boots", states: [state] }, "Rare", "Tempered"),
  ).toBe(true);
  expect(permits({ category: "Boots" }, "Rare", "Tempered")).toBe(false);
});

it("validates the requested handler version before returning any catalogue", () => {
  const versioned = (version: number) => ({
    ...action,
    effects: action.effects.map((e) => ({ ...e, version })),
  });
  expect(() => setup([], versioned(2))).toThrow(/Unsupported/);
  expect(() => setup([], versioned(1))).not.toThrow();
  const registry = new Map(operations);
  registry.set("add@2", operations.get("add")!);
  expect(() => setup([], versioned(2), registry)).toThrow(/rarity@2/);
  registry.set("rarity@2", operations.get("rarity")!);
  expect(() => setup([], versioned(2), registry)).not.toThrow();
  expect(() =>
    setup(
      [],
      { ...versioned(2), effects: [{ op: "add@2", value: 0 }] },
      registry,
    ),
  ).toThrow();
});

it("uses the reviewed class technique contract regardless of catalogue origin", () => {
  const cls = {
    kind: "class",
    id: "class:Boots",
    name: "Boots",
    grammar: "equipment",
    rareSlots: 3,
    requires: [],
  };
  const resolve = (techniques: string[]) =>
    resolveKnowledge(
      facts.parse([...base, { ...cls, techniques }]),
      new Set(),
      reference,
      "tech",
    ).acquisition.classes.get("Boots")?.techniques;
  expect(resolve([])).toEqual([]);
  expect(resolve(["essence@1"])).toEqual(["essence@1"]);
  expect(() => resolve(["essence@2"])).toThrow();
  expect(() => resolve(["mark@1", "mark@1"])).toThrow();
  const { c } = setup();
  const view = { ...c.view, techniques: resolve(["essence@1"])! };
  expect(preview(view, "alchemy").reason).toMatch(/unavailable/);
  expect(
    preview({ ...view, techniques: resolve(["omen@1"])! }, "alchemy").choices
      .length,
  ).toBeGreaterThan(0);
  expect(preview(view, action.id).choices).toEqual(
    preview(c.view, action.id).choices,
  );
});

it("validates conditional containers independently of roll order", async () => {
  const { layout, validateContainers } = await import("../src/identities");
  const core = { id: "Core", groups: ["seed"], limit: 1 };
  const extra = { id: "Rune", groups: ["a", "b"], limit: 1, requires: "Core" };
  const item = {
    states: [
      {
        rarity: "Rare",
        named: true,
        transitions: [],
        Prefix: 1,
        Suffix: 1,
        containers: [core, extra],
      },
    ],
  };
  expect(layout(item, "Rare", ["a"])).toBe(false);
  expect(layout(item, "Rare", ["a", "seed"])).toBe(true);
  expect(layout(item, "Rare", ["seed", "a", "b"])).toBe(false);
  expect(() =>
    validateContainers([{ ...core, requires: "Rune" }, extra]),
  ).toThrow(/Cyclic/);
  expect(() =>
    validateContainers([core, { ...extra, groups: ["seed"] }]),
  ).toThrow(/Ambiguous/);
});

it("rejects contradictory level bands and excludes higher levels before weighting", () => {
  const band = (n: number) => ({
    ...action,
    effects: [
      action.effects[0]!,
      { op: "ceiling", value: n },
      { op: "add", value: 1 },
    ],
  });
  const { c } = setup([], band(1));
  const choices = preview(c.view, action.id).choices;
  expect(choices.length).toBeGreaterThan(0);
  expect(choices.every((t) => t.level === 1)).toBe(true);
  expect(() => setup([], band(0))).toThrow(/ceiling/);
  expect(() =>
    setup([], {
      ...band(1),
      effects: [...band(1).effects.slice(0, 2), { op: "add", value: 2 }],
    }),
  ).toThrow(/ceiling/);
});
