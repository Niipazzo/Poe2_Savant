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

function scan(text: string, costs: Record<string, number> = {}) {
  const item = parseItem(text);
  if (item.status !== "Item") throw Error("fixture");
  const view = resolvePool([reference], item, {
    league: exchangeLeague,
    patch: "1.0",
  });
  const advice = techniques(item, view, {
    costs,
    quotes: [],
    stale: false,
    staleCosts: [],
  });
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
  expect(scan(one).matches.map((m) => m.id)).toEqual(["S-LIGHT"]);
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
