# Local modifier pools and weights

## Coverage on 2026-12-17

Savant already stores revisioned base and modifier facts in local SQLite. Revision 2 adds Beryl on boots. Keep the existing observation stream and player prices separate. Copied items reveal possibilities but are selected by players and often rescanned. Counting these as independent random rolls would bias any odds.

### Verified action, revision 1

Use only with the 0.5.5 reference rules and a matching market or item patch. The supported goal is a single guaranteed life addition to unrestricted magic boots at item level 65 or higher with at least 30% movement speed and at least 30% in one elemental resistance. The rare upgrade opens room for another prefix. Both existing explicit modifiers must be identified.

| Currency | Prefix | Life range | Probability of at least 80 life |
|---|---|---:|---:|
| Essence of the Body | Robust | 80–99 | 100% |
| Greater Essence of the Body | Rotund | 100–119 | 100% |

Checked the Boots mappings IncreasedLife6 and IncreasedLife7 in [PoB Essence.lua](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/732031fad4a21147c6f15c3d18cb553a32c1d537/src/Data/Essence.lua) against [ModItem.lua](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/732031fad4a21147c6f15c3d18cb553a32c1d537/src/Data/ModItem.lua), the [upgrade mechanic](https://poe2db.tw/us/Essence), [standard](https://poe2db.tw/us/Essence_of_the_Body) and [Greater](https://poe2db.tw/us/Greater_Essence_of_the_Body) references. Lesser falls below the goal. Perfect has no boots mapping. These are curated facts. The references may share underlying game data. No live in-game rolls were performed.

The guarantee concerns the affix, never the sale. Supply the as-is value and plausible low and high resale values of the whole rare item for each tier. Evaluate all four combinations. Fixed cost and monotone profit, ROI and loss thresholds make the endpoints sufficient. A changed winner or changed decision means Manual Review. Figures shown for a qualifying path use its low estimate. A random Regal is a mechanical possibility outside this comparison. Generic Hit and Miss observations have no route identity and cannot substitute for tier-specific prices.

### Why random rolls remain unresolved

[PoE2DB](https://poe2db.tw/us/Boots_str) warns that spawn weights are unavailable in game files. In the pinned PoB data, the movement speed eligibility flags are binary. For example, filtering the Rough Greaves prefix groups for item level 65 yields 42 candidate tiers, including one meeting the 30% speed goal. This does **not** establish a 1/42 chance. [Craft of Exile](https://www.craftofexile.com/weightings?game=poe2) describes inference using recombinators and possible patch drift. [LazyPoe2](https://github.com/andyanthoine/LazyPoe2) is another useful reference for displaying odds, with shared sources. Agreement from a downstream application is insufficient independent validation.

## Proposed local database extension

1. Build immutable snapshots offline. Index by game patch, data revision, base tags, action and variant, side, item level and modifier group. Include blocked groups, item restrictions, tier bounds, source revision, content hash, retrieval date and reuse permission. Keep raw third-party exports out of releases unless permission covers redistribution.
2. Keep membership and probability evidence distinct. A weight record needs method, estimate, uncertainty interval, sample count, provenance and status (unknown, inferred, verified, disputed or obsolete). Missing weight differs from a verified zero. Track explicit guarantees separately.
3. Validate complete eligible pools after exclusions and action rules. Check group selection, tier selection and within-tier roll distributions separately. The [0.5.0 update](https://poe2db.tw/us/Version_0.5.0) changed Greater Augmentation's floor, illustrating why patch-specific rules matter. Never normalize partial pools or assume equal odds.
4. Use #11 confirmed before/action/after events for prospective validation. Include failures, exclusions and repeated attempts, deduplicate rescans, quarantine uncertain identity and separate patches. Compare held-out outcomes and independent reference cases. Retain uncertainty until competing plausible distributions agree on the verdict.
5. Import approved snapshots in a transaction after schema and integrity checks. Preserve previous revisions for rollback. Bind outcomes to the snapshot used at evaluation. Reject an unknown patch or mismatched revision for probability advice. No background downloads or gameplay AI.

This extension is a design proposal. The current build stores the versioned catalogue and ships the bounded essence rules in code. It does not import estimated random weights.
