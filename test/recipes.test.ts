import { it, expect } from "vitest";
import { parseItem } from "../src/parser";
import { resolvePool, reference } from "../src/pools";
import { techniques } from "../src/techniques";
import { exchangeLeague } from "../src/prices";
import {
  library,
  matchRecipes,
  decodeRecipe,
  encodeRecipe,
} from "../src/recipes";
import { route, sandals } from "./item-samples";

function scan(
  text: string,
  costs: Record<string, number> = {},
  eligibility: import("../src/identities").Eligibility = {},
) {
  const item = parseItem(text);
  if (item.status !== "Item") throw Error("fixture");
  const view = resolvePool([reference], item, {
    league: exchangeLeague,
    patch: "1.0",
  });
  const advice = techniques(
    item,
    { ...view, ...eligibility },
    {
      costs,
      quotes: [],
      stale: false,
      staleCosts: [],
    },
  );
  return { advice, view, matches: matchRecipes(view, advice) };
}
it("accounts for all research candidates and rejects modified or retired packs", () => {
  expect(library.filter((r) => r.id.startsWith("R-"))).toHaveLength(46);
  expect(library.filter((r) => r.id.startsWith("INV-"))).toHaveLength(10);
  expect(new Set(library.map((r) => r.id)).size).toBe(library.length);
  for (const r of library) {
    expect(r.source).toMatch(/^https:\/\//);
    if (r.reason) {
      expect(() => decodeRecipe(JSON.stringify(r))).toThrow();
      continue;
    }
    expect(decodeRecipe(encodeRecipe(r))).toEqual(r);
    expect(() =>
      decodeRecipe(JSON.stringify({ ...r, patch: "0.5.5" })),
    ).toThrow();
    expect(() =>
      decodeRecipe(JSON.stringify({ ...r, steps: ["Repeat indefinitely"] })),
    ).toThrow();
  }
  expect(() => decodeRecipe("oops")).toThrow();
});
it("offers real life ranges at 55, preserves prices and gates higher goals by scan", () => {
  const id = "S-BOOTS-LIFE";
  const a = scan(sandals, { "Greater Essence of the Body": 7 });
  expect(
    a.matches.find((m) => m.id === id)?.options.map((o) => o.cost),
  ).toContain(7);
  expect(a.matches.some((m) => m.id === "R-BOOTS-MS-RES")).toBe(false);
  expect(scan(route.weak).matches.some((m) => m.id === id)).toBe(false);
  expect(scan(route.hit).matches.some((m) => m.id === id)).toBe(false);
  const high = scan(route.pair.replace("Level: 70", "Level: 82"));
  const resist = high.matches.find((m) => m.id === "R-BOOTS-MS-RES")!;
  expect(resist.options.map((o) => o.name).sort()).toEqual([
    "Greater Essence of Grounding",
    "Greater Essence of Thawing",
  ]);
});
it("only matches verified scopes and exact input sets", () => {
  const { view, advice } = scan(route.pair);
  expect(matchRecipes({ ...view, preview: true }, advice)).toEqual([]);
  expect(
    matchRecipes(view, {
      ...advice,
      rows: advice.rows.map((r) => ({ ...r, kind: "Check" })),
    }),
  ).toEqual([]);
  expect(
    matchRecipes(view, {
      ...advice,
      rows: advice.rows.map((r) => ({
        ...r,
        inputs: [...r.inputs, ...r.inputs],
      })),
    }),
  ).toEqual([]);
  expect(scan(route.pair + "\nMirrored").matches).toEqual([]);
  expect(scan(route.pair + "\nPatch: 9.0").matches).toEqual([]);
  expect(advice.rows.some((r) => r.name.includes("Homogenising"))).toBe(false);
});
it("recomputes each step from the scan and stops at Rare", () => {
  const find = (text: string) =>
    scan(text).matches.find((m) => m.id === "R-OPEN-TRANS-AUG-REGAL")
      ?.options[0]?.name;
  expect([route.start, route.fast, route.pair, route.hit].map(find)).toEqual([
    "Orb of Transmutation",
    "Orb of Augmentation",
    "Regal Orb",
    undefined,
  ]);
});
it("names only isolated losses and refuses tied Whittling", () => {
  const { view, advice, matches } = scan(route.hit);
  const lone = matches.find((m) => m.id === "R-CHAOS-ERASURE-LONE-MOD")!;
  expect(lone.options.map((o) => o.name)).toEqual([
    "Chaos Orb + Omen of Dextral Erasure",
  ]);
  expect(lone.options[0]?.detail).toContain("of the Volcano");
  const tied = structuredClone(view);
  tied.input!.installed[1]!.level = 38;
  expect(
    matchRecipes(tied, advice).some((m) => m.id === "R-CHAOS-WHITTLING"),
  ).toBe(false);
});

it("requires exactly one desecrated instance for Light", () => {
  const one = route.hit.replace(
    "Suffix Modifier",
    "Desecrated Suffix Modifier",
  );
  const two = one.replace("Prefix Modifier", "Desecrated Prefix Modifier");
  expect(scan(one).matches.map((m) => m.id)).toEqual([
    "S-LIGHT",
    "R-FORGEMARK-NEAR-FINISHED",
  ]);
  expect(scan(two).matches).toEqual([]);
});
it("never substitutes a regular currency when the Perfect gate fails", () => {
  expect(
    scan(route.start.replace("Level: 70", "Level: 82")).matches.find(
      (r) => r.id === "R-OPEN-PERFECT-TRANS-AUG",
    )?.options[0]?.name,
  ).toBe("Perfect Orb of Transmutation");
  expect(
    scan(route.start).matches.some((r) => r.id === "R-OPEN-PERFECT-TRANS-AUG"),
  ).toBe(false);
  expect(
    scan(route.start.replace("Level: 70", "Level: 69")).matches.some(
      (r) => r.id === "R-OPEN-PERFECT-TRANS-AUG",
    ),
  ).toBe(false);
});
it("blocks a mismatched GGG resource even when the name looks right", () => {
  const { view, advice } = scan(sandals);
  const wrong = {
    ...advice,
    rows: advice.rows.map((row) => ({
      ...row,
      inputs: row.inputs.map((i) => ({ ...i, id: "wrong" })),
    })),
  };
  expect(matchRecipes(view, wrong)).toEqual([]);
});

it("omits a redundant side omen and keeps ordinary replacements on full gear", () => {
  const { view } = scan(route.hit);
  const item = parseItem(route.hit);
  if (item.status !== "Item") throw Error();
  const input = view.input!;
  const run = () =>
    techniques(item, view, {
      quotes: [],
      stale: false,
      staleCosts: [],
      costs: { "Exalted Orb": 1 },
    });
  input.occupied.Prefix = 3;
  const advice = run();
  expect(
    advice.rows.some((r) =>
      /Sinistral Exaltation|Dextral Exaltation/.test(r.name),
    ),
  ).toBe(false);
  expect(
    matchRecipes(view, advice)
      .find((m) => m.id === "R-EXALT-SIDE-FILL")
      ?.options.map((o) => o.name),
  ).toEqual(["Exalted Orb"]);
  input.occupied.Suffix = 3;
  expect(run().rows.filter((r) => r.name.endsWith("Hide"))).toHaveLength(3);
  input.restriction = "Fractured Item";
  expect(run().rows).toEqual([]);
});

it("limits Sanguar Thread to eligible levelling rolls", () => {
  const { view } = scan(route.hit);
  const item = parseItem(route.hit);
  if (item.status !== "Item") throw Error();
  const run = () =>
    techniques(item, view, {
      quotes: [],
      stale: false,
      staleCosts: [],
      costs: {},
    }).rows.some((r) => r.name === "Sanguar Thread");
  item.mods.forEach((m) => (m.tier = 2));
  view.input!.level = 36;
  expect(run()).toBe(false);
  view.input!.level = 35;
  expect(run()).toBe(true);
  item.mods.forEach((m) => (m.tier = 1));
  expect(run()).toBe(false);
});

function rareOptions() {
  const { view } = scan(route.hit);
  const item = parseItem(route.hit);
  if (item.status !== "Item") throw Error();
  const input = view.input!;
  const run = (costs: Record<string, number> = {}) => {
    const advice = techniques(item, view, {
      quotes: [],
      stale: false,
      staleCosts: [],
      costs,
    });
    return {
      ...advice,
      matches: matchRecipes(view, advice),
      find: (name: string) => advice.rows.find((r) => r.name === name),
    };
  };
  return { input, run };
}
it("filters bloodvials by slot, suffix, level and restrictions", () => {
  const { input, run } = rareOptions();
  const vials = () =>
    run()
      .rows.filter((r) => r.name.startsWith("Bloodvial"))
      .map((r) => r.name);
  expect(vials()).toEqual(["Bloodvial of Eldra"]);
  expect(run().find("Bloodvial of Eldra")?.detail).toContain("of the Volcano");
  input.category = "Amulets";
  expect(vials()).toEqual(["Bloodvial of Rithva", "Bloodvial of Sevira"]);
  input.category = "Belts";
  expect(vials()).toEqual(["Bloodvial of Sevira"]);
  input.category = "Bows";
  expect(vials()).toEqual(["Bloodvial of Komaki"]);
  input.level = 64;
  expect(vials()).toEqual([]);
  input.level = 65;
  input.restriction = "Corrupted";
  expect(run().rows).toEqual([]);
});
it("routes bones by available sides and blocks repeat desecration", () => {
  const { input, run } = rareOptions();
  expect(
    run().find("Preserved Rib + Omen of Dextral Necromancy"),
  ).toBeDefined();
  input.occupied.Suffix = 3;
  expect(run().rows.filter((r) => r.name.includes("Necromancy"))).toEqual([]);
  expect(run().find("Preserved Rib")?.effect).toContain("prefix");
  expect(run().matches.some((r) => r.id === "R-DESECRATE-LAST-SLOT")).toBe(
    true,
  );
  input.occupied.Prefix = 3;
  expect(run().find("Preserved Rib")?.kind).toBe("Removal");
  expect(run().matches.some((r) => r.id === "R-DESECRATE-LAST-SLOT")).toBe(
    false,
  );
  expect(run().matches.some((r) => r.id === "R-DESECRATE-FULL-SWAP")).toBe(
    true,
  );
  input.restriction = "Desecrated";
  expect(run().find("Preserved Rib")).toBeUndefined();
});
it("compares two rolls only within a grade, preserving the option to stop", () => {
  const { run } = rareOptions();
  const option = (orb: number) =>
    run({ "Exalted Orb": orb, "Omen of Greater Exaltation": 4 }).find(
      "Exalted Orb + Omen of Greater Exaltation",
    );
  expect(option(1)?.detail).toContain("separate rolls cost 3 Ex less");
  expect(option(8)?.detail).toContain("bundle costs 4 Ex less");
  expect(option(8)?.detail).toContain("stop");
  expect(
    run().find("Exalted Orb + Omen of Greater Exaltation")?.detail,
  ).not.toContain("Ex less");
});
it("identifies a unique side minimum, skips redundant omens and explains ties", () => {
  const { input, run } = rareOptions();
  const option = "Chaos Orb + Omen of Sinistral Erasure + Omen of Whittling";
  const [a, b] = input.installed.filter((t) => t.side === "Prefix");
  const suffix = input.installed.find((t) => t.side === "Suffix")!;
  input.installed = structuredClone([a!, b!, suffix]);
  const [x, y, z] = input.installed;
  x!.level = 46;
  y!.level = 42;
  z!.level = 38;
  expect(run().find(option)?.detail).toContain(y!.name);
  y!.level = 46;
  expect(run().find(option)).toBeUndefined();
  expect(run().limits.join()).toContain("tie");
  y!.level = 34;
  expect(run().find(option)).toBeUndefined();
});

it("keeps optional reveal and retry costs separate from the current step", () => {
  const costs = {
    "Preserved Rib": 4,
    "Omen of Abyssal Echoes": 9,
    "Orb of Annulment": 1,
    "Omen of Light": 12,
  };
  const bone = scan(route.hit, costs).advice.rows.find(
    (r) => r.name === "Preserved Rib",
  )!;
  expect(bone.cost).toBe(4);
  expect(bone.detail).toContain("extra 9 Ex");
  const light = scan(
    route.hit.replace("Suffix Modifier", "Desecrated Suffix Modifier"),
    costs,
  ).advice.rows.find((r) => r.name.includes("Omen of Light"))!;
  expect(light.cost).toBe(13);
  expect(light.detail).toContain("17 Ex");
});
it("never targets a desecrated suffix with a vial", () => {
  const { advice } = scan(
    route.hit.replace("Suffix Modifier", "Desecrated Suffix Modifier"),
  );
  expect(advice.rows.some((r) => r.name.startsWith("Bloodvial"))).toBe(false);
});
import { rankNext } from "../src/nextCraft";
const context = {
  budget: 50,
  trade: 20,
  sale: null,
  signals: [],
  block: "",
  scanId: 1,
};
it("ranks one actual step, with independent price and stop gates", () => {
  const pick = (
    costs: Record<string, number>,
    text = sandals,
    ctx: Parameters<typeof rankNext>[2] = context,
  ) => {
    const { view, advice } = scan(text, costs);
    return rankNext(view, advice, ctx);
  };
  const cheap = { "Essence of the Body": 3, "Greater Essence of the Body": 4 };
  expect(pick(cheap).first?.row.name).toBe("Essence of the Body");
  expect(
    pick({ ...cheap, "Greater Essence of the Body": 2 }).first?.row.name,
  ).toBe("Greater Essence of the Body");
  expect(pick({}, route.start).stop).toMatch(/Missing price/);
  expect(pick({ "Orb of Transmutation": 1 }, route.start).first?.row.cost).toBe(
    1,
  );
  expect(pick(cheap, sandals, { ...context, budget: 2 }).stop).toMatch(
    /budget/,
  );
  expect(
    pick({ "Exalted Orb": 1 }, route.hit, { ...context, sale: 30 }).stop,
  ).toMatch(/sell-now/);
});
it("requires releasing the specific at-risk roll", () => {
  const { view, advice } = scan(route.hit, {
    "Chaos Orb": 1,
    "Omen of Dextral Erasure": 2,
  });
  expect(rankNext(view, advice, context).first).toBeUndefined();
  const released = view.input!.installed.map((t) => t.side === "Suffix");
  expect(rankNext(view, advice, context, released).first?.row.cost).toBe(3);
});

it("excludes disabled and retired follow-ups from supported removal advice", () => {
  const text = route.hit.replace(
    "Suffix Modifier",
    "Desecrated Suffix Modifier",
  );
  for (const eligibility of [
    { techniques: ["removal@1"] },
    { unavailable: ["Preserved Rib"] },
  ]) {
    const light = scan(
      text,
      { "Preserved Rib": 4 },
      eligibility,
    ).advice.rows.find((r) => r.name.includes("Omen of Light"))!;
    expect(light.detail).not.toContain("Preserved Rib");
  }
  const bone = scan(
    route.hit,
    {},
    { unavailable: ["Omen of Abyssal Echoes"] },
  ).advice.rows.find((r) => r.name === "Preserved Rib")!;
  expect(bone.detail).not.toContain("Echoes");
});
