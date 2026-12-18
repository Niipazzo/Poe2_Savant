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

// Player-supplied PoE2 copies from testing #5.
export const waystone = `Item Class: Waystones
Rarity: Rare
Bleak Navigation
Waystone (Tier 12)
--------
Monster Level: 76
Revives Available: 2 (augmented)
Item Rarity: +14% (augmented)
Pack Size: +7% (augmented)
Monster Rarity: +19% (augmented)
Monster Effectiveness: +16% (augmented)
Waystone Drop Chance: +50% (augmented)
--------
Item Level: 78
--------
{ Prefix Modifier "Shattering" (Tier: 1) }
Monsters Break Armour equal to 26(25-30)% of Physical Damage dealt
{ Prefix Modifier "Infernal" (Tier: 1) }
Monsters deal 18(15-19)% of Damage as Extra Fire
{ Suffix Modifier "of Drought" (Tier: 1) }
Players gain 34(35-30)% reduced Flask Charges
{ Suffix Modifier "of the Prism" (Tier: 1) }
+31(30-34)% Monster Elemental Resistances
--------
Can be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.`;
export const trap = `Item Class: Traps
Rarity: Magic
Discharging Refined Trap of Nourishment
--------
Physical Damage: 36-59
Lightning Damage: 11-177 (lightning)
Critical Hit Chance: 10.00%
Attacks per Second: 1.70
--------
Requires: Level 61, 54 Dex, 64 Int
--------
Item Level: 70
--------
{ Implicit Modifier }
+1 to Trap Limit
--------
Grants Skill: Shrapnel Trap
--------
{ Prefix Modifier "Discharging" (Tier: 3) — Damage, Elemental, Lightning, Attack }
Adds 11(1-12) to 177(154-212) Lightning Damage
{ Suffix Modifier "of Nourishment" (Tier: 1) — Life, Attack }
Grants 5 Life per Enemy Hit`;
// Synthetic beginner boots route. The final two snapshots are alternative rolls.
const speed = `{ Prefix Modifier "Cheetah's" }
30% increased Movement Speed`;
const fire = `{ Suffix Modifier "of the Volcano" }
+35(31-35)% to Fire Resistance`;
function boots(rarity: string, name: string, ...mods: string[]) {
  return [
    "Item Class: Boots",
    "Rarity: " + rarity,
    name,
    "--------",
    "Item Level: 70",
    "--------",
    ...mods,
  ].join("\n");
}
export const route = {
  start: boots("Normal", "Rough Greaves"),
  fast: boots("Magic", "Cheetah's Rough Greaves", speed),
  resist: boots("Magic", "Rough Greaves of the Volcano", fire),
  pair: boots("Magic", "Cheetah's Rough Greaves of the Volcano", speed, fire),
  hit: boots(
    "Rare",
    "Quiet Step\nRough Greaves",
    speed,
    fire,
    '{ Prefix Modifier "Robust" }\n+90(80-99) to maximum Life',
  ),
  miss: boots(
    "Rare",
    "Dark Step\nRough Greaves",
    speed,
    fire,
    '{ Suffix Modifier "of the Brute" }\n+8(5-8) to Strength',
  ),
  weak: boots(
    "Magic",
    "Runner's Rough Greaves",
    '{ Prefix Modifier "Runner\'s" }\n10% increased Movement Speed',
  ),
};
// Player scans from #6. Preserve advanced modifier headers and decimal bounds.
export const sandals = `Item Class: Boots
Rarity: Magic
Gazelle's Studded Sandals of Convalescence
--------
Energy Shield: 58
--------
Requires: Level 54, 72 Int
--------
Item Level: 55
--------
{ Prefix Modifier "Gazelle's" (Tier: 3) — Speed }
25% increased Movement Speed
{ Suffix Modifier "of Convalescence" (Tier: 2) — Life }
13.9(13.1-18) Life Regeneration per second`;

export const trail = `Item Class: Boots
Rarity: Rare
Empyrean Trail
Bound Sandals
--------
Quality: +20% (augmented)
Energy Shield: 222 (augmented)
--------
Requires: Level 65, 86 Int
--------
Item Level: 81
--------
{ Prefix Modifier "Cheetah's" (Tier: 2) — Speed }
30% increased Movement Speed
{ Prefix Modifier "Dauntless" (Tier: 3) — Energy Shield }
68(68-79)% increased Energy Shield
{ Prefix Modifier "Pulsing" (Tier: 2) — Energy Shield }
+42(42-47) to maximum Energy Shield
{ Suffix Modifier "of Platinum Skin" (Tier: 5) }
+144(125-163) to Stun Threshold
{ Suffix Modifier "of Recuperation" (Tier: 1) — Life }
19.3(18.1-23) Life Regeneration per second
{ Desecrated Suffix Modifier "of Archaeology" (Tier: 1) }
17(15-18)% increased Rarity of Items found`;

export const spanBoots = `Item Class: Boots
Rarity: Rare
Blood Span
Cinched Boots
--------
Evasion Rating: 222
--------
Requires: Level 65, 86 (unmet) Dex
--------
Item Level: 79
--------
{ Prefix Modifier "Chalybeous" (Tier: 1) — Mana }
+108(105-124) to maximum Mana
{ Prefix Modifier "Cheetah's" (Tier: 2) — Speed }
30% increased Movement Speed
{ Suffix Modifier "of the Walrus" (Tier: 4) — Elemental, Cold, Resistance }
+30(26-30)% to Cold Resistance
{ Suffix Modifier "of Dissipation" (Tier: 2) — Elemental, Cold, Ailment }
51(51-55)% reduced Chill Duration on you`;
export const rapidQuiver = `Item Class: Quivers
Rarity: Magic
Rapid Primed Quiver of Renown
--------
Requires: Level 51
--------
Item Level: 81
--------
{ Implicit Modifier — Attack, Speed }
8(7-10)% increased Attack Speed
--------
{ Prefix Modifier "Rapid" (Tier: 2) — Speed }
35(31-35)% increased Projectile Speed
{ Suffix Modifier "of Renown" (Tier: 1) — Attack, Speed }
16(14-16)% increased Attack Speed
--------
Can only be equipped if you are wielding a Bow.`;
