# Local equipment catalogue

Revision `savant:equipment:3:` was checked on 2026-12-17. It covers 89 boot base names plus Divine Crown, Temple Maul and Prismatic Ring. Revision 2 adds the Beryl mana prefix on boots from IncreasedMana1 in the pinned ModItem snapshot. Revision 3 adds Chalybeous (IncreasedMana9) and of Dissipation (ReducedChillDuration4) from the same snapshot. The 47 definitions include movement speed, elemental resistances and selected life, strength, evasion, mana regeneration and lightning affixes. The pool is partial. A missing match is unknown.

## Evidence and reuse

- Reference facts were checked against [Path of Building Community for PoE2, revision 732031f](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/732031fad4a21147c6f15c3d18cb553a32c1d537/src/Data), specifically the boots, helmet, ring and mace base records and ModItem. The game data credits Grinding Gear Games. Savant records a curated factual summary. No permission to redistribute upstream raw files is assumed.
- [Rarity](https://www.poe2wiki.net/wiki/Rarity) describes standard affix limits. Open slots refer to the current rarity. Normal equipment has no explicit affix slots until upgraded. Magic allows one per side and rare allows three per side. Special classes outside this catalogue have unknown capacity.
- The [reference fixtures](../test/item-samples.ts) have their own notice. The sample maul and ring have ranges that differ from this snapshot. Their copied values remain visible. Neither the patch nor the cause of the discrepancies has been established.

## Boots inspection checks

The [inspection tests](../test/framework.test.ts) separate the copied header, rank and values from catalogue ranges and pool verification. The player identified the fractured Empyrean Trail as Conquerors of Wraeclast (CoW). Its exact build is unknown. This is a regression sample only. Recheck availability in any later league before using it as evidence.

| Sample | Observation | Remaining gaps |
| --- | --- | --- |
| Empyrean Trail, Bound Sandals, item level 81 | The rune adds 18% fire resistance and consumes no affix. Three prefixes and three suffixes leave zero slots. Cheetah's T2 and of Convalescence T2 match catalogue shapes and ranges. | Dauntless T3, Pulsing T2, of the Sage T3 and of Archaeology T1 lack definitions. Two suffixes are fractured and one is desecrated. Keep Manual Review. |
| Blood Span, Cinched Boots | Four catalogue matches and one slot free on each side. | Chalybeous and of Dissipation lack reviewed pool entries. |
| Studded Sandals | Gazelle's and of Convalescence fill both magic slots. | Copied ranks need independent confirmation wherever the reference lacks rank evidence. |

## Interpretation

Match both class and base. Match modifiers using stat shape, affix evidence, applicable base and roll bounds. A tier number comes from the inspected item only. Multiple lines under one header occupy one slot. Implicits, enchants and runes do not occupy explicit slots.

Only show candidates for an applicable base, sufficient item level, open side and unoccupied group. A disputed definition or unclassified explicit modifier suppresses the pool. The pool is independent of crafting action rules, costs and spawn weights.

See [modifier pools and weight evidence](mod-pools.md) for action-specific coverage.

## Updating

Keep previous revisions. Add a new revision ID when facts change. Record attribution, confidence, applicable patch or unknown, review date and validation evidence. On startup Savant inserts missing rows in a transaction. A different record at the same ID is left intact and excluded from active matches. Gameplay uses the validated in-memory snapshot with no network calls.
