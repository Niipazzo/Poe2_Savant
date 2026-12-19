// Aliases only for compatibility with historical Ex/Div records and the original exchange feed.
export const legacyUnits = {
  Ex: "Exalted Orb",
  Div: "Divine Orb",
  Chaos: "Chaos Orb",
  reference: "Metadata/Items/Currency/CurrencyAddModToRare",
} as const;

export const historicalAliases: Record<string, string> = {
  Ex: legacyUnits.Ex,
  Div: legacyUnits.Div,
  Chaos: legacyUnits.Chaos,
};
// Only profiles created before explicit accounting carried these denominations.
export function historicalAccount(scope: { accounting?: string | undefined }) {
  return scope.accounting || "Ex";
}
