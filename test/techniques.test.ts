import { highlights } from "../src/techniques";
import { it, expect } from "vitest";
import { techniques, quote, type Prices } from "../src/techniques";
import { essences, catalysts, resourceId } from "../src/resources";
import { reference, resolvePool } from "../src/pools";
import { parseItem } from "../src/parser";
import { exchangeLeague } from "../src/prices";
import { route, sandals } from "./item-samples";
const prices: Prices = {
  costs: { "Regal Orb": 1, "Greater Essence of the Body": 7 },
  quotes: [],
  staleCosts: [],
  stale: false,
};
function read(text: string) {
  const item = parseItem(text);
  if (item.status !== "Item") throw Error("fixture");
  return {
    item,
    view: resolvePool([reference], item, {
      league: exchangeLeague,
      patch: "1.0",
    }),
  };
}
it("keeps guaranteed and random outcomes distinct independently of level 65", () => {
  const { item, view } = read(sandals);
  const rows = techniques(item, view, prices).rows;
  const life = rows.find((r) => r.name === "Greater Essence of the Body")!;
  expect(life.effect).toContain("100–119");
  expect(life.cost).toBe(7);
  expect(life.detail).toContain("3 known follow-up groups");
  expect(life.detail).toContain("1 prefix");
  expect(rows.find((r) => r.name === "Regal Orb")?.effect).toMatch(/random/i);
  expect(rows.some((r) => r.name.includes("Perfect Essence"))).toBe(false);
});
it("blocks duplicate groups, restrictions and patch drift", () => {
  const { item, view } = read(route.pair);
  expect(
    techniques(item, view, prices).rows.some((r) =>
      r.name.includes("Insulation"),
    ),
  ).toBe(false);
  view.input!.patch = "9.9";
  expect(techniques(item, view, prices).rows).toEqual([]);
  const m = read(sandals + "\nMirrored");
  expect(techniques(m.item, m.view, prices).rows).toEqual([]);
});
it("binds exchange quotes by id, tracks full conditional costs and flags indicative quotes", () => {
  const q = {
    id: "Metadata/Items/Currency/OmenOnRegalPrefix",
    price: 2,
    confidence: "Supported" as const,
  };
  const names = ["Regal Orb", "Omen of Sinistral Coronation"];
  expect(quote(names, prices).cost).toBeNull();
  expect(quote(names, { ...prices, quotes: [q] }).cost).toBe(3);
  expect(
    quote(names, { ...prices, quotes: [{ ...q, confidence: "Conflict" }] }),
  ).toMatchObject({ cost: 3, warning: "routes disagree" });
  expect(quote(names, { ...prices, quotes: [q], stale: true }).stale).toBe(
    true,
  );
});
it("checks actual free sides and removal risk", () => {
  const { item, view } = read(route.hit);
  const { rows } = techniques(item, view, prices);
  expect(
    rows.find((r) => r.name.includes("Dextral Erasure"))?.detail,
  ).toContain("of the Volcano");
  expect(
    rows.some(
      (r) =>
        r.name.includes("Sinistral Exaltation") &&
        r.name.includes("Greater Exaltation"),
    ),
  ).toBe(false);
  expect(
    rows.some(
      (r) => r.name.includes("Whittling") && r.detail.includes("Robust"),
    ),
  ).toBe(true);
});
it("maps catalyst families and separates jewel, jewellery and belt", () => {
  const { item, view } = read(route.pair);
  for (const category of ["Rings", "Jewels", "Belts"]) {
    view.input!.category = category;
    const list = techniques({ ...item, category }, view, prices)
      .rows.filter((r) => r.name.includes("Catalyst"))
      .map((r) => r.name);
    if (category === "Belts") expect(list).toEqual([]);
    else
      expect(list).toContain(
        (category === "Jewels" ? "Refined " : "") + "Xoph's Catalyst",
      );
  }
  expect(catalysts.length).toBe(26);
  expect(new Set(essences.map((r) => resourceId(r.name))).size).toBe(76);
});

it("keeps a safe addition ahead of Chaos and checks all constrained losses", () => {
  const { item, view } = read(route.hit);
  const advice = techniques(item, view, prices);
  expect(highlights(advice.rows)[0]?.name).toBe("Exalted Orb");
  expect(advice.rows.some((r) => r.name.includes("Whittling"))).toBe(true);
  expect(
    advice.rows.find((r) => r.name.includes("Greater Annulment"))?.inputs
      .length,
  ).toBe(3);
});
it("blocks the nonweapon accuracy conflict and resolves Command on a sceptre", () => {
  const { item, view } = read(route.fast);
  view.input!.category = "Gloves";
  view.blocked = ["IncreasedAccuracy"];
  expect(techniques(item, view, prices).limits).toContain(
    "Greater Essence of Battle · conflicting affix group",
  );
  view.input!.category = "Sceptres";
  expect(
    techniques(item, view, prices).rows.find(
      (r) => r.name === "Essence of Command",
    )?.effect,
  ).toContain("55–64");
});
it("keeps Perfect interactions conditional and only offers Light for a confirmed desecration", () => {
  const { item, view } = read(route.hit);
  view.input!.category = "Body Armours";
  const opts = techniques(item, view, prices);
  const perfect = opts.rows.filter((r) =>
    r.name.startsWith("Perfect Essence of the Body"),
  );
  expect(perfect.length).toBe(3);
  expect(perfect.every((r) => r.kind === "Check")).toBe(true);
  const d = read(
    route.hit.replace("Suffix Modifier", "Desecrated Suffix Modifier"),
  );
  expect(
    techniques(d.item, d.view, prices)
      .rows.filter((r) => r.kind === "Removal")
      .map((r) => r.name),
  ).toEqual(["Orb of Annulment + Omen of Light"]);
});
it("uses the scanned quality cap and never suggests a belt catalyst", () => {
  const { item, view } = read(route.pair);
  view.input!.category = "Rings";
  const capped = techniques(
    { ...item, properties: ["Quality (Fire Modifiers): +20%"] },
    view,
    prices,
  );
  expect(capped.rows.some((r) => r.kind === "Quality")).toBe(false);
  expect(capped.limits.join(" ")).toContain("cap");
});

it("ranks guarantees by reviewed priority even after relabeling and reordering", () => {
  const option = (name: string, priority: number) => ({
    name,
    priority,
    kind: "Guaranteed" as const,
    inputs: [],
    cost: null,
    warning: "",
    display: undefined,
    stale: false,
    effect: "",
    detail: "",
  });
  const rows = [option("Greater distraction", 5), option("A", 1)];
  expect(highlights(rows)[0]?.name).toBe("A");
  expect(highlights(rows.reverse())[0]?.name).toBe("A");
});
