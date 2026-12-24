import { resourceNames } from "./resources";
import { ids, type Unit } from "./prices";

export const revision = {
  version: 1,
  date: "2026-12-17",
  patch: null,
  source: "Savant rules over GGG Currency Exchange metadata IDs",
  rights:
    "Project-authored rules and labels only. No third-party item database included.",
};
const currency = "Metadata/Items/Currency/";
const prefix = currency + "Currency";
export const names = new Map(
  Object.entries(ids).map(([key, name]) => [
    (key === "StrongboxKey" ? currency : prefix) + key,
    name,
  ]),
);
const labels = new Map([
  ...resourceNames,
  ["Metadata/Items/Pinnacle/BurningMonolithKey1", "Ancient Crisis Fragment"],
  ["Metadata/Items/Pinnacle/BurningMonolithKey2", "Faded Crisis Fragment"],
  ["Metadata/Items/Pinnacle/BurningMonolithKey3", "Weathered Crisis Fragment"],
  [currency + "OmenOnAbyssRerollOptions", "Omen of Abyssal Echoes"],
  [currency + "OmenOnAnnulRemoveAbyssMod", "Omen of Light"],
  [prefix + "VerisiumMetal1", "Verisium"],
  [prefix + "AfflictionShard", "Simulacrum Splinter"],
  [prefix + "BreachShard", "Breach Splinter"],
]);
const rules: [string, RegExp][] = [
  ["Waystones", /^(?:Maps|Waystones)\//],
  ["Vaal", /^Currency\/(?:CurrencyIncursion|Incursion\/)/],
  ["Ritual", /^(?:Currency\/Ritual\/|Pinnacle\/Ritual)/],
  ["Breach", /^(?:Currency\/Breach\/|Pinnacle\/Breach)/],
  ["Delirium", /^(?:Currency\/Delirium\/|Pinnacle\/Delirium)/],
  ["Uncut Gems", /^Gems\/(Skill|Support|Reservation)GemUncut\d+$/],
  ["Lineage Gems", /^Gems?\/Support/],
  ["Abyssal Bones", /^(Currency\/AbyssalBenchTicket|SoulCores\/\w+Gaze$)/],
  ["Essences", /^Currency\/Currency(Lesser|Greater|Perfect|Corrupted)?Essence/],
  ["Runes", /^SoulCores\/(Rune|Emergent)/],
  ["Idols", /^SoulCores\/(Idol|Carved|Talisman)/],
  ["Soul Cores", /^SoulCores\/(SoulCore|ThesisOf|AugmentAnoint)/],
  [
    "Omens",
    /^(Currency\/Omen|Expedition\/Expedition2Logbook(Medved|Olroth|Uhtred|Vorana)$)/,
  ],
  ["Liquid Emotions", /^Currency\/(Endgame)?DistilledEmotion/],
  [
    "Expedition",
    /^(Expedition\/Expedition|Currency\/Currency(ArcaneFlux|SetKalguuranSkillGemLevel|UpgradeInherentTo))/,
  ],
  [
    "Catalysts",
    /^(Currency\/Currency(Jewellery|JewelQuality|BreachShard)|MapFragments\/CurrencyBreachFragment)/,
  ],
  ["Verisium", /^Currency\/Currency(Verisium|RerollRemnant)/],
  ["Forgemarks & Bloodmarks", /^Currency\/Conquerors(Reforge|Blood)/],
  [
    "Fragments",
    /^(MapFragments\/|Pinnacle\/|Ultimatum\/TrialmasterKey|Currency\/(CurrencyAfflictionShard|Conquerors\/\w+Key|\w+\/\w+PinnacleKey))/,
  ],
];
export const categories = [
  "Currency",
  ...rules.map(([name]) => name).sort(),
  "Other / unmapped",
];
const known = new Set(names.values());
export function legacyLabel(id: string) {
  return (
    names.get(id) ??
    labels.get(id) ??
    (id.split("/").pop() || id).replace(/([a-z])([A-Z])/g, "$1 $2")
  );
}
export function describeItem(id: string) {
  const path = id.replace(/^Metadata\/Items\//, "");
  const category =
    rules.find(([, pattern]) => pattern.test(path))?.[0] ??
    (names.has(id) || known.has(id) ? "Currency" : "Other / unmapped");
  const exact =
    names.get(id) ?? labels.get(id) ?? (known.has(id) ? id : undefined);
  const gem = /^Gems\/(Skill|Reservation|Support)GemUncut(\d+)$/.exec(path);
  const label =
    exact ??
    (gem
      ? "Uncut " +
        (gem[1] === "Reservation" ? "Spirit" : gem[1]) +
        " Gem (Level " +
        gem[2] +
        ")"
      : legacyLabel(id)
          .replace(/^(Currency |Support Gem )(?=.)/, "")
          .replace(/([a-zA-Z])(\d+)/g, "$1 $2"));
  return { id, category, label, derived: !exact, version: revision.version };
}
export function displayName(id: string) {
  return describeItem(id).label;
}

// Optional listing evidence supplied by the future #48 service. Never an exchange rate.
export type Listing = {
  source: string;
  league: string;
  category: string;
  id: string;
  name: string;
  variant: string;
  corrupted: boolean;
  price: number | null;
  currency: Unit;
  count: number;
  at: number;
  staleAt: number;
};
export function listingRows(listings: readonly Listing[], league: string) {
  const latest = new Map<string, Listing>();
  for (const item of listings) {
    if (item.league !== league) continue;
    const key = JSON.stringify([
      item.source,
      item.category,
      item.id,
      item.variant,
      item.corrupted,
    ]);
    if ((latest.get(key)?.at ?? -Infinity) < item.at) latest.set(key, item);
  }
  return [...latest].map(([key, item]) => ({ ...item, key }));
}
