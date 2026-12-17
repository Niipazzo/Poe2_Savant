export const materials = [
  "Divine Orb",
  "Chaos Orb",
  "Essence of the Body",
  "Greater Essence of the Body",
  "Orb of Alchemy",
  "Vaal Orb",
  ...[
    "Orb of Transmutation",
    "Orb of Augmentation",
    "Regal Orb",
    "Exalted Orb",
  ].flatMap((name) => [
    ...(name === "Exalted Orb" ? [] : [name]),
    "Greater " + name,
    "Perfect " + name,
  ]),
  "Artificer's Orb",
  "Armourer's Scrap",
  "Blacksmith's Whetstone",
  "Gemcutter's Prism",
  "Glassblower's Bauble",
  "Arcanist's Etcher",
];
export const types = [
  "As-is",
  "Listing",
  "Sale",
  "Hit",
  "Miss",
  "Checked",
  "BodyLow",
  "BodyHigh",
  "GreaterLow",
  "GreaterHigh",
] as const;
export type Valuation = (typeof types)[number];
export type Unit = "Ex" | "Div";
export type Scope = { league: string; patch: string; unit: Unit };
export type Pin = {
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
export const ninjaLeague = "Conquerors of Wraeclast";
export type RequestMarket =
  | { op: "ninja" }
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
  if (!Number.isFinite(amount) || amount < 0) return null;
  if (from === to) return amount;
  if (rate === null || !Number.isFinite(rate) || rate <= 0) return null;
  const n = from === "Div" ? amount * rate : amount / rate;
  return Number.isFinite(n) && (n > 0 || amount === 0) ? n : null;
}
export function decimal(text: string) {
  if (!/^(?:\d{1,12}(?:\.\d{1,10})?|\.\d{1,10})$/.test(text.trim()))
    throw Error("Enter a non-negative decimal amount.");
  return Number(text);
}
export function parsePrices(raw: string): Price[] {
  if (raw.length > 8192 || !raw.trim())
    throw Error("Paste up to 8,192 characters.");
  const seen = new Set<string>();
  return raw
    .trim()
    .split(/\r?\n/)
    .map((line, i) => {
      const parts = line.split(/[,\t]/).map((s) => s.trim());
      const [key, amount = "", unit] = parts;
      const name = materials.find(
        (m) => m.toLowerCase() === key?.toLowerCase(),
      );
      const currency =
        unit?.toLowerCase() === "div"
          ? "Div"
          : unit?.toLowerCase() === "ex"
            ? "Ex"
            : null;
      if (
        parts.length !== 3 ||
        !name ||
        !currency ||
        seen.has(name) ||
        (name === "Divine Orb" && currency !== "Ex")
      )
        throw Error(
          "Row " +
            (i + 1) +
            " needs a unique supported name, price and Ex or Div. Quote Divine Orb in Ex.",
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
