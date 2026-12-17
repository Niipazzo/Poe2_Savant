import { it, expect } from "vitest";
import { parseScan, priceScan } from "../src/scanPrice";
const sample = (name: string) =>
  "Item Class: Stackable Currency\nRarity: Currency\n" +
  name +
  "\n--------\nStack Size: 7/20";
const rate = (name: string, price: number) => ({
  name,
  price,
  currency: "Ex" as const,
  at: 1,
  source: "GGG",
});
const id = "Metadata/Items/Currency/OmenOnAnnulRemoveAbyssMod";
const rates = [rate("Divine Orb", 200), rate(id, 2408), rate("Chaos Orb", 10)];
it("shows the unit price below, at and above one Divine", () => {
  for (const [name, price] of [
    ["Omen of Light", "12.04 Div"],
    ["Divine Orb", "1.00 Div"],
    ["Chaos Orb", "10.00 Ex"],
  ] as const) {
    const scan = parseScan(sample(name));
    if (scan.status !== "Trade") throw Error("trade");
    expect(priceScan(scan, { rates, exchange: 200 }, new Map(), 1)?.price).toBe(
      price,
    );
  }
});
it("resolves exact names from local aliases and refuses ambiguous variants", () => {
  const scan = parseScan(sample("Uncut Skill Gem") + "\nLevel: 12");
  if (scan.status !== "Trade") throw Error("trade");
  const gem = "Metadata/Items/Gems/SkillGemUncut";
  const prices = {
    rates: [rate(gem + "12", 1), rate(gem + "13", 10)],
    exchange: null,
  };
  expect(priceScan(scan, prices, new Map(), 1)?.price).toBe("1.00 Ex");
  expect(priceScan({ ...scan, level: null }, prices, new Map(), 1)).toBeNull();
  expect(
    priceScan(
      { ...scan, name: "Alias", level: null },
      prices,
      new Map([[gem + "12", "Alias"]]),
      1,
    )?.price,
  ).toBe("1.00 Ex");
});
