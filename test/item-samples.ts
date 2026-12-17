/* Fixtures from https://github.com/Kvan7/Exiled-Exchange-2/blob/dc2a099b925dd3812540d1cf4188a3da0a8f68ea/renderer/specs/Parser/items.ts
MIT License

Copyright (c) 2020 Alexander Drozdov

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

 */
export const [normal, magic, rare] = [
  "Item Class: Helmets\nRarity: Normal\nSuperior Divine Crown\n--------\nQuality: +9% (augmented)\nArmour: 174 (augmented)\nEnergy Shield: 60 (augmented)\n--------\nRequires: Level 75, 67 (augmented) Str, 67 (augmented) Int\n--------\nItem Level: 81\n",
  'Item Class: Two Hand Maces\nRarity: Magic\nCrackling Temple Maul of the Brute\n--------\nPhysical Damage: 35-72\nLightning Damage: 1-50 (lightning)\nCritical Hit Chance: 5.00%\nAttacks per Second: 1.20\n--------\nRequires: Level 28, 57 (augmented) Str\n--------\nItem Level: 32\n--------\n{ Prefix Modifier "Crackling" (Tier: 7) — Damage, Elemental, Lightning, Attack }\nAdds 1(1-4) to 50(46-66) Lightning Damage\n{ Suffix Modifier "of the Brute" (Tier: 8) — Attribute }\n+8(5-8) to Strength\n',
  'Item Class: Rings\nRarity: Rare\nRune Loop\nPrismatic Ring\n--------\nRequires: Level 45\n--------\nItem Level: 79\n--------\n{ Implicit Modifier — Elemental, Fire, Cold, Lightning, Resistance }\n+8(7-10)% to all Elemental Resistances\n--------\n{ Prefix Modifier "Vaporous" (Tier: 3) — Defences }\n+143(124-151) to Evasion Rating\n{ Suffix Modifier "of the Wrestler" (Tier: 7) — Attribute }\n+12(9-12) to Strength\n{ Suffix Modifier "of Warmth" (Tier: 3) — Mana }\n8(8-12)% increased Mana Regeneration Rate\n5% increased Light Radius\n{ Suffix Modifier "of the Penguin" (Tier: 7) — Elemental, Cold, Resistance }\n+15(11-15)% to Cold Resistance\n',
] as const;
