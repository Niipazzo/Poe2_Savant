import { it, expect } from "vitest";
import { parseItem } from "../src/parser";
import { reference, resolvePool } from "../src/pools";
import { preview } from "../src/preview";
import { route, sandals } from "./item-samples";
import { exchangeLeague } from "../src/prices";
import { compileAction } from "../src/actionPrograms";
import {
  changeTargets,
  actionPool,
  replacementChoices,
} from "../src/actionPools";
import { simulate } from "../packages/adapters/capabilities";
it("shares protected losses across manual preview, strategy pool and public outcomes", () => {
  const view = read(route.pair),
    input = view.input!;
  const [a, b] = input.installed.map((t) => t.group) as [string, string];
  const action = {
    id: "action:keep",
    name: "Keep",
    conditions: { level: 1, categories: [], tags: [] },
    costs: ["charge", "charge"],
    from: input.rarity,
    effects: [
      { op: "protect", value: a },
      { op: "remove", value: "any" },
    ],
  };
  const program = compileAction(action, (x) => x);
  const active = { ...view, actions: [program] };
  expect(actionPool(active, program.id).reason).toBe("");
  expect(
    changeTargets(
      input,
      program.change!,
      program.side,
      program.protectedGroups,
    ).map((t) => t.group),
  ).toEqual([b]);
  expect(preview(active, program.id, { remove: 0 }).used).toBe(0);
  const result = preview(active, program.id, { remove: 1 });
  expect(result.used).toBe(1);
  const projection = simulate(
    {
      rarity: input.rarity,
      level: input.level,
      category: input.category,
      tags: input.tags,
      containers: [
        { id: "glyph", groups: [a, b], installed: [a, b], limit: 2 },
      ],
    },
    action,
    { charge: 3 },
    {},
  );
  expect(
    projection.outcomes.map((x) => x.item.containers[0]!.installed),
  ).toEqual([result.after.map((t) => t.group)]);
  expect(projection.cost).toBe(6);
  const replace = compileAction(
    { ...action, effects: [...action.effects, { op: "add", value: 0 }] },
    (x) => x,
  );
  expect(replacementChoices(active, replace, input.installed[0]!)).toEqual([]);
  expect(
    preview({ ...active, retired: [program.id] }, program.id, { remove: 1 })
      .used,
  ).toBe(0);
  const reroll = compileAction(
    {
      ...action,
      effects: [action.effects[0]!, { op: "reroll", value: "any" }],
    },
    (x) => x,
  );
  const example = preview({ ...view, actions: [reroll] }, program.id, {
    edge: "low",
  });
  expect(example.values[0]).toBe(input.rolled[0]![0]);
});
function read(text: string, book = reference) {
  const item = parseItem(text);
  if (item.status !== "Item") throw Error("fixture");
  return resolvePool([book], item, { league: exchangeLeague, patch: "1.0" });
}
it("takes one independent step without changing the Magic scan", () => {
  const view = read(route.pair),
    before = structuredClone(view);
  const pick = preview(view, "regal").choices.find((t) => t.name === "Robust")!;
  const result = preview(view, "regal", { ids: [pick.id] });
  expect(result.after.map((t) => t.name)).toEqual([
    "Cheetah's",
    "of the Volcano",
    "Robust",
  ]);
  expect([result.rarity, result.used]).toEqual(["Rare", 1]);
  expect(preview(view, "augment").used).toBe(0);
  expect(view).toEqual(before);
  expect(
    preview(read(sandals), "regal", { variant: "Perfect", ids: [pick.id] })
      .used,
  ).toBe(0);
});
it("handles Normal, Magic, Rare, missing inputs and invalid requests", () => {
  for (const [text, action] of [
    [route.start, "transmute"],
    [route.fast, "augment"],
    [route.hit, "exalt"],
  ] as const) {
    const pool = read(text);
    const first = preview(pool, action).choices[0]!;
    expect(preview(pool, action, { ids: [first.id] }).used).toBe(1);
    expect(preview(pool, action, { ids: ["unknown"] }).used).toBe(0);
  }
  for (const s of ["Mirrored", "Unmodifiable"])
    expect(
      preview(read(route.hit + "\n" + s), "annul", { remove: 1 }).used,
    ).toBe(0);
  expect(parseItem(route.hit + "\nCorrupted").status).not.toBe("Item");
  expect(preview(read(route.fast), "annul", { remove: 0 }).used).toBe(0);
});
it("unblocks the removed group, keeps the others and consumes one on a replacement miss", () => {
  const view = read(route.hit);
  const annul = preview(view, "annul", { remove: 2 });
  expect(annul.after.map((t) => t.name)).toEqual([
    "Cheetah's",
    "of the Volcano",
  ]);
  expect(annul.used).toBe(1);
  const choices = preview(view, "chaos", { remove: 2 }).choices;
  expect(choices.some((t) => t.group === "MovementVelocity")).toBe(false);
  expect(choices.some((t) => t.group === "IncreasedLife")).toBe(true);
  const miss = choices.find((t) => t.side === "Suffix")!;
  expect(preview(view, "chaos", { remove: 2, ids: [miss.id] }).used).toBe(1);
  expect(preview(view, "chaos", { remove: 2 }).used).toBe(0);
});
it("builds four distinct Alchemy affixes, rejecting duplicates and partial selections", () => {
  const pool = read(route.start);
  const ids: string[] = [];
  for (let i = 0; i < 4; i++) {
    const p = preview(pool, "alchemy", { ids });
    expect(p.used).toBe(0);
    ids.push(p.choices[0]!.id);
  }
  const p = preview(pool, "alchemy", { ids });
  expect(new Set(p.after.map((t) => t.group)).size).toBe(4);
  expect(p.used).toBe(1);
  expect(preview(pool, "alchemy", { ids: ids.map(() => ids[0]!) }).used).toBe(
    0,
  );
  expect(preview(read(route.fast), "alchemy").reason).toMatch(/Magic/);
});
it("preserves fixed Divine stats and rejects linked rolls", () => {
  const p = preview(read(route.hit), "divine", { edge: "low" });
  expect(p.values).toEqual([30, 31, 80]);
  expect(p.used).toBe(1);
  expect(preview(read(route.fast), "divine", { edge: "high" }).used).toBe(0);
  const view = read(route.hit, structuredClone(reference));
  view.input!.installed[1]!.bounds.push([1, 3]);
  expect(preview(view, "divine", { edge: "low" }).used).toBe(0);
});

it("distinguishes a new roll of the same tier from surviving values", () => {
  const view = read(route.hit);
  const same = preview(view, "chaos", {
    remove: 2,
    ids: [view.input!.installed[2]!.id],
  });
  expect(same.used).toBe(1);
  expect(same.originalIndices).toEqual([0, 1, null]);
});
it("recomputes spawn eligibility and both slot counts after removal on a full Rare", () => {
  const book = structuredClone(reference);
  const robust = book.mods.find((t) => t.name === "Robust")!;
  robust.adds = ["test-life"];
  book.mods.push({
    ...robust,
    id: "armour-test",
    name: "Armoured",
    group: "Armour",
    adds: [],
    lines: ["+90 Armour"],
    bounds: [[90, 90]],
  });
  const hidden = book.mods.find((t) => t.name === "Stout")!;
  hidden.rules.unshift(["test-life", false]);
  const view = read(
    route.hit +
      '\n{ Prefix Modifier "Armoured" }\n+90 Armour\n{ Suffix Modifier "of the Seal" }\n+7(6-10)% to Cold Resistance\n{ Suffix Modifier "of the Cloud" }\n+8(6-10)% to Lightning Resistance',
    book,
  );
  expect(preview(view, "exalt").reason).toMatch(/full/i);
  const next = preview(view, "chaos", { remove: 2 });
  expect(next.choices.every((t) => t.side === "Prefix")).toBe(true);
  expect(next.choices).toContainEqual(hidden);
  const sequence = compileAction(
    {
      id: "action:swap",
      name: "Swap",
      costs: ["charge"],
      from: "Rare",
      conditions: { level: 1, categories: [], tags: [] },
      effects: [
        { op: "side", value: "Prefix" },
        { op: "remove", value: "any" },
        { op: "add", value: 0 },
      ],
    },
    (x) => x,
  );
  const scoped = { ...view, actions: [sequence] };
  expect(preview(scoped, sequence.id, { remove: 2 }).choices).toContainEqual(
    hidden,
  );
  expect(
    preview(scoped, sequence.id, { remove: 2, ids: [hidden.id] }).after.at(-1),
  ).toEqual(hidden);
  const input = structuredClone(view.input!);
  input.states = [
    {
      rarity: "Rare",
      named: true,
      Prefix: 3,
      Suffix: 3,
      transitions: [],
      containers: [
        { id: "parent", groups: [robust.group], limit: 1 },
        {
          id: "child",
          groups: [input.installed[1]!.group],
          requires: "parent",
          limit: 1,
        },
      ],
    },
  ];
  expect(preview({ ...scoped, input }, sequence.id, { remove: 2 }).used).toBe(
    0,
  );
  expect(
    replacementChoices({ ...scoped, input }, sequence, input.installed[2]!),
  ).toEqual([]);
  expect(
    preview(view, "chaos", { remove: 2, variant: "Perfect" }).choices,
  ).not.toContainEqual(hidden);
});
