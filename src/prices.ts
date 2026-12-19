import { legacyUnits } from "./currencyDefaults";
import { exchangeAmount } from "./conversion";
export const divineName = legacyUnits.Div;
export const ids: Record<string, string> = {
  ModValues: divineName,
  RerollRare: legacyUnits.Chaos,
  EssenceLife: "Essence of the Body",
  GreaterEssenceLife: "Greater Essence of the Body",
  UpgradeToRare: "Orb of Alchemy",
  Corrupt: "Vaal Orb",
  AddEquipmentSocket: "Artificer's Orb",
  ArmourQuality: "Armourer's Scrap",
  WeaponQuality: "Blacksmith's Whetstone",
  GemQuality: "Gemcutter's Prism",
  FlaskQuality: "Glassblower's Bauble",
  MagicQuality: "Arcanist's Etcher",
};
for (const [key, name] of Object.entries({
  UpgradeToMagic: "Orb of Transmutation",
  AddModToMagic: "Orb of Augmentation",
  UpgradeMagicToRare: "Regal Orb",
  AddModToRare: legacyUnits.Ex,
  RerollRare: legacyUnits.Chaos,
})) {
  ids[key] = name;
  ids[key + "2"] = "Greater " + name;
  ids[key + "3"] = "Perfect " + name;
}
Object.assign(ids, {
  IncursionCorruptTablet: "Ancient Infuser",
  RemoveMod: "Orb of Annulment",
  IncursionDoubleCorrupt: "Architect's Orb",
  AddEquipmentSocketShard: "Artificer's Shard",
  UpgradeRandomly: "Orb of Chance",
  UpgradeRandomlyShard: "Chance Shard",
  IncursionModifySoulCore: "Core Destabiliser",
  IncursionDoubleCorruptGem: "Crystallised Corruption",
  FractureRare: "Fracturing Orb",
  IncursionMutateCorruptionEnchantArmour: "Kopec's Orb of Sacrifice",
  AddSkillGemSocket3: "Lesser Jeweller's Orb",
  AddSkillGemSocket5: "Perfect Jeweller's Orb",
  IncursionCasterWeaponQuality: "Vaal Arcanist's Infuser",
  IncursionWeaponOrArmourQualityHigh: "Vaal Armourer's Infuser",
  IncursionMartialWeaponQuality: "Vaal Blacksmith's Infuser",
  IncursionMutateUnique: "Vaal Cultivation Orb",
  IncursionVaalIncubator: "Vaal Siphoner",
  StrongboxKey: "Cryptic Key",
  HinekorasLock: "Hinekora's Lock",
  AddSkillGemSocket4: "Greater Jeweller's Orb",
  IncursionMutateCorruptionEnchantJewellery: "Kamasa's Orb of Sacrifice",
  Duplicate: "Mirror of Kalandra",
  IncursionExtractAllSocketablesCurrency: "Orb of Extraction",
  UpgradeToMagicShard: "Transmutation Shard",
  IncursionJewelleryQuality: "Vaal Catalysing Infuser",
  Identification: "Scroll of Wisdom",
  IncursionMutateCorruptionEnchantWeapon: "Yaomac's Orb of Sacrifice",
  IncursionMutateCorruptionEnchantJewel: "Yugul's Orb of Sacrifice",
  UpgradeMagicToRareShard: "Regal Shard",
});
export const materials = Object.values(ids).filter((n) => n !== legacyUnits.Ex);
export const activeTypes = [
  "As-is",
  "Listing",
  "Sale",
  "Hit",
  "Miss",
  "Checked",
] as const;
export const types = [
  ...activeTypes,
  "BodyLow",
  "BodyHigh",
  "GreaterLow",
  "GreaterHigh",
] as const;

export type Valuation = (typeof types)[number];
export type Unit = string;
export type Scope = {
  league: string;
  patch: string;
  unit: Unit;
  accounting?: string;
  display?: string;
};
export type Pin = {
  stateKey?: string;
  comparableKeys?: string[];
  rarity?: string;
  id: string;
  name: string;
  level: number;
  league?: string;
  patch?: string;
  mods: string[];
};
export type Entry =
  | { kind: "rates"; raw: string; source: "manual" | "paste" }
  | {
      kind: "item";
      id: string;
      confirmAgainst?: string;
      type: Valuation;
      value: string;
      currency: Unit;
      note: string;
    };
import { release } from "./gameContext";
export const exchangeLeague: string = release.league;
export type RequestMarket =
  | { op: "exchange" }
  | { op: "pin" }
  | { op: "scope"; scope: Scope }
  | { op: "save"; entry: Entry };
export type Price = { name: string; price: number; currency: Unit };
export const isUnit = (value: unknown): value is Unit =>
  value === "Ex" || value === "Div";
export function convert(
  amount: number,
  from: Unit,
  to: Unit,
  rate: number | null,
) {
  if (from === to) return exchangeAmount(amount, 1);
  if (!isUnit(from) || !isUnit(to)) return null;
  return from === "Div"
    ? exchangeAmount(amount, rate)
    : exchangeAmount(amount, 1, rate);
}
export function decimal(text: string) {
  if (!/^(?:\d{1,12}(?:\.\d{1,10})?|\.\d{1,10})$/.test(text.trim()))
    throw Error("Enter a non-negative decimal amount.");
  return Number(text);
}
export function parsePrices(
  raw: string,
  supported: readonly string[] = materials,
  units?: Record<string, string>,
): Price[] {
  if (raw.length > 8192 || !raw.trim())
    throw Error("Paste up to 8,192 characters.");
  const seen = new Set<string>();
  return raw
    .trim()
    .split(/\r?\n/)
    .map((line, i) => {
      const parts = line.split(/[,\t]/).map((s) => s.trim());
      const [key, amount = "", unit] = parts;
      const name = supported.find(
        (m) => m.toLowerCase() === key?.toLowerCase(),
      );
      const currency =
        (unit && units
          ? Object.entries(units).find(([key, value]) =>
              [key, value].some((x) => x.toLowerCase() === unit.toLowerCase()),
            )?.[0]
          : undefined) ??
        (unit?.toLowerCase() === "div"
          ? "Div"
          : unit?.toLowerCase() === "ex"
            ? "Ex"
            : null);
      if (
        parts.length !== 3 ||
        !name ||
        !currency ||
        seen.has(name) ||
        (!units && name === legacyUnits.Div && currency !== "Ex")
      )
        throw Error(
          "Row " +
            (i + 1) +
            (units
              ? " needs a unique supported name, price and registered unit."
              : " needs a unique supported name, price and Ex or Div. Quote Divine Orb in Ex."),
        );
      seen.add(name);
      let price = 0;
      try {
        price = decimal(amount);
      } catch {
        /* Report the row below. */
      }
      if (price <= 0)
        throw Error("Row " + (i + 1) + " needs a positive decimal price.");
      return { name, price, currency };
    });
}

const displayRate = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export function currencyPrice(n: number | null, unit: Unit) {
  if (n === null) return "Rate missing";
  return (n > 0 && n < 0.005 ? "<0.01" : displayRate.format(n)) + " " + unit;
}
