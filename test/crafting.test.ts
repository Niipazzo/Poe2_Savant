import { release, resolveContext } from "../src/gameContext";
import { describe, it, expect } from "vitest";
import { parseItem } from "../src/parser";
import { analyse } from "../src/catalogue";
import { catalogue } from "../src/definitions";
import { guide, compareStep } from "../src/strategies";
import {
  route,
  normal,
  waystone,
  sandals,
  trail,
  spanBoots,
} from "./item-samples";
function inspect(text: string) {
  const item = parseItem(text);
  if (item.status !== "Item") throw Error("bad sample");
  return guide(
    item,
    analyse(item, catalogue),
    resolveContext(release, release, "fixture", item),
  );
}
describe("manual boots route", () => {
  it.each([
    [route.start, "transmute", ["transmute"]],
    [route.fast, "augment", ["augment", "regal"]],
    [route.resist, "augment", ["augment", "regal"]],
    [route.pair, "regal", ["regal"]],
    [route.hit, null, []],
    [route.weak, null, ["augment", "regal"]],
  ] as const)(
    "separates legal options from strategy %#",
    (text, next, allowed) => {
      const g = inspect(text);
      expect(g.next?.id ?? null).toEqual(next);
      expect(g.actions.filter((a) => !a.reason).map((a) => a.id)).toEqual(
        allowed,
      );
      expect(
        g.actions.every((a) => a.reason === null || a.reason.length > 0),
      ).toBe(true);
    },
  );
  it.each([
    route.start + "\nMirrored",
    route.fast + "\nUnidentified",
    route.pair + "\nSanctified",
    route.fast.replace("30%", "31%"),
    route.fast + "\n--------\nUnknown line",
    route.fast.replace("Rough", "Mystery"),
    route.start + "\nPatch: 9.0",
    route.pair + "\n{ Suffix Modifier }\n+6 to Strength",
    waystone,
  ])("withholds unverified suggestions %#", (text) => {
    const g = inspect(text);
    expect(g.outcome).toBe("unknown");
    expect(g.next).toBeNull();
    expect(g.actions.every((a) => a.reason)).toBe(true);
  });
  it("keeps action support separate from the boots target", () => {
    expect(inspect(normal).actions[0]?.reason).toBeNull();
    expect(inspect(normal).next).toBeNull();
    expect(inspect(route.start.replace("70", "64")).next).toBeNull();
  });
  it("requires a compatible transition without claiming identity", () => {
    const compare = (a: string, b: string) =>
      compareStep(inspect(a), inspect(b));
    expect(compare(route.start, route.fast)).toBe("progress");
    expect(compare(route.fast, route.pair)).toBe("progress");
    expect(compare(route.pair, route.hit)).toBe("success");
    expect(compare(route.pair, route.miss)).toBe("partial");
    expect(compare(route.start, route.weak)).toBe("failure");
    for (const change of ["Sockets: S", "Quality: +10%"]) {
      expect(
        compare(
          route.fast,
          route.pair.replace("Item Level:", change + "\nItem Level:"),
        ),
      ).toBe("unknown");
    }
    expect(compare(route.fast, route.fast)).toBe("unchanged");
    expect(compare(route.fast, route.hit)).toBe("unknown");
    expect(compare(route.pair, route.hit.replace("+35", "+34"))).toBe(
      "unknown",
    );
    expect(compare(route.fast, route.pair.replace("70", "71"))).toBe("unknown");
  });
});
describe("player boots", () => {
  it("identifies every Blood Span modifier", () => {
    expect(inspect(spanBoots).unresolved).toBe(false);
    expect(inspect(spanBoots).snapshot.mods).toHaveLength(4);
  });
  it.each([
    [sandals, 0, "25% movement speed", "level 65"],
    [trail, 0, "All six affixes", "desecrated"],
    [spanBoots, 1, "30% movement speed", "30% cold resistance"],
  ] as const)("explains usable evidence %#", (text, slots, first, second) => {
    const item = parseItem(text);
    if (item.status !== "Item") throw Error("bad scan");
    expect(analyse(item, catalogue).open).toEqual({
      Prefix: slots,
      Suffix: slots,
    });
    const info = inspect(text);
    expect(info.reason).toContain(first);
    expect(info.reason).toContain(second);
    expect(info.next).toBeNull();
  });
});

it("separates targeted and random upgrades from the level 65 goal", () => {
  const g = inspect(sandals);
  expect(g.actions.find((a) => a.id === "regal")?.reason).toBeNull();
  expect(g.actions.find((a) => a.id === "augment")?.blocked).toBe(true);
  expect(g.upgrades.map((c) => c.name)).toEqual(["Regal Orb"]);
  expect(g.upgrades[0]?.effect).toContain("random");
  expect(g.next).toBeNull();
  expect(inspect(sandals + "\nMirrored").upgrades).toEqual([]);
  expect(inspect(sandals.replace("13.9", "19.1")).upgrades).toEqual([]);
  expect(inspect(route.hit).upgrades).toEqual([]);
  expect(
    inspect(
      sandals
        .replace("25% increased Movement Speed", "+80(80-99) to maximum Life")
        .replaceAll("Gazelle's", "Robust"),
    ).upgrades.map((c) => c.name),
  ).toEqual(["Regal Orb"]);
});
