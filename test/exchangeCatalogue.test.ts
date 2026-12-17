import { expect, it } from "vitest";
import {
  describeItem,
  listingRows,
  type Listing,
} from "../src/exchangeCatalogue";
import { displayName } from "../src/consensus";
const base = "Metadata/Items/";
it("distinguishes gem levels and preserves unknown IDs", () => {
  const a = describeItem(base + "Gems/SkillGemUncut12");
  expect(a.category).toBe("Uncut Gems");
  expect(a.label).toContain("Level 12");
  expect(a.label).not.toBe(displayName(base + "Gems/SkillGemUncut13"));
  expect(describeItem(base + "Gem/SupportGemFlamepierce").category).toBe(
    "Lineage Gems",
  );
  expect(describeItem(base + "Unknown/FutureItem2")).toMatchObject({
    category: "Other / unmapped",
    derived: true,
    id: base + "Unknown/FutureItem2",
  });
});
it("keeps listings separate by variant, corruption and league", () => {
  const sample: Listing = {
    source: "poe.ninja",
    category: "Unique Weapons",
    league: "A",
    id: "iron",
    variant: "20",
    corrupted: false,
    name: "Iron",
    price: 2,
    currency: "Div",
    at: 12,
    count: 3,
    staleAt: 100,
  };
  const rows = listingRows(
    [
      sample,
      { ...sample, at: 15 },
      { ...sample, league: "B" },
      { ...sample, variant: "10" },
      { ...sample, corrupted: true },
    ],
    "A",
  );
  expect(rows).toHaveLength(3);
  expect(rows[0]?.at).toBe(15);
  expect(new Set(rows.map((r) => r.key)).size).toBe(3);
});

it("keeps all fifteen groups reachable, including exceptions to path rules", () => {
  const sample = {
    Currency: "Currency/CurrencyModValues",
    Fragments: "MapFragments/VaultKeyBreach",
    "Abyssal Bones": "SoulCores/AmanamusGaze",
    "Uncut Gems": "Gems/SupportGemUncut2",
    "Lineage Gems": "Gems/SupportOlrothsConviction",
    Essences: "Currency/CurrencyEssenceLife",
    "Soul Cores": "SoulCores/ThesisOfSouls",
    Idols: "SoulCores/CarvedMajesty",
    Runes: "SoulCores/RuneCold",
    Omens: "Expedition/Expedition2LogbookMedved",
    Expedition: "Expedition/Expedition2Logbook",
    "Liquid Emotions": "Currency/DistilledEmotion1",
    Catalysts: "MapFragments/CurrencyBreachFragment",
    Verisium: "Currency/CurrencyVerisiumMetal1",
    "Forgemarks & Bloodmarks": "Currency/ConquerorsBloodmoon",
  };
  for (const [category, path] of Object.entries(sample))
    expect(describeItem(base + path).category).toBe(category);
});
