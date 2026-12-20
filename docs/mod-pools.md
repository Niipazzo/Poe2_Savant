# Local modifier pools and weights

## Staging new modifiers

In the offline patch envelope set `create: true` only for a new modifier ID. Supply a complete tier and its definition, or link a definition-only modifier through `changes.requires`. Include each class ID there. Existing tag records must cover the definition, eligibility rules and added tags. Corrections use the same identities and a higher revision. The highest revision within a batch wins. Conflicting revisions, missing dependencies and inconsistent bounds stop review.

The [staging tests](../test/patchEvidence.test.ts) demonstrate both forms. Weight evidence retains the source URL, private-local permission, review date, revision and game scope. Estimates require a method, positive sample count and interval containing the estimate. Only a confirmed zero excludes a tier by weight. Test weights are synthetic. Staging never publishes them. Recheck or retire scoped entries before changing releases.

## Coverage on 2026-12-17

Savant already stores revisioned base and modifier facts in local SQLite. Revision 2 adds Beryl on boots. Keep the existing observation stream and player prices separate. Copied items reveal possibilities but are selected by players and often rescanned. Counting these as independent random rolls would bias any odds.

### Historical example only, revision 1

Retired under [ADR 0006](adr/0006-framework-v1.md). Never use these 0.5.5 figures for current advice. The historical goal was a single guaranteed life addition to unrestricted magic boots at item level 65 or higher with at least 30% movement speed and at least 30% in one elemental resistance. The rare upgrade opens room for another prefix. Both existing explicit modifiers must be identified.

| Currency | Prefix | Life range | Probability of at least 80 life |
|---|---|---:|---:|
| Essence of the Body | Robust | 80–99 | 100% |
| Greater Essence of the Body | Rotund | 100–119 | 100% |

Checked the Boots mappings IncreasedLife6 and IncreasedLife7 in [PoB Essence.lua](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/732031fad4a21147c6f15c3d18cb553a32c1d537/src/Data/Essence.lua) against [ModItem.lua](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/732031fad4a21147c6f15c3d18cb553a32c1d537/src/Data/ModItem.lua), the [upgrade mechanic](https://poe2db.tw/us/Essence), [standard](https://poe2db.tw/us/Essence_of_the_Body) and [Greater](https://poe2db.tw/us/Greater_Essence_of_the_Body) references. Lesser falls below the goal. Perfect has no boots mapping. These are curated facts. The references may share underlying game data. No live in-game rolls were performed.

The guarantee concerns the affix, never the sale. Supply the as-is value and plausible low and high resale values of the whole rare item for each tier. Evaluate all four combinations. Fixed cost and monotone profit, ROI and loss thresholds make the endpoints sufficient. A changed winner or changed decision means Manual Review. Figures shown for a qualifying path use its low estimate. A random Regal is a mechanical possibility outside this comparison. Generic Hit and Miss observations have no route identity and cannot substitute for tier-specific prices.

### Why random rolls remain unresolved

[PoE2DB](https://poe2db.tw/us/Boots_str) warns that spawn weights are unavailable in game files. In the pinned PoB data, the movement speed eligibility flags are binary. For example, filtering the Rough Greaves prefix groups for item level 65 yields 42 candidate tiers, including one meeting the 30% speed goal. This does **not** establish a 1/42 chance. [Craft of Exile](https://www.craftofexile.com/weightings?game=poe2) describes inference using recombinators and possible patch drift. [LazyPoe2](https://github.com/andyanthoine/LazyPoe2) is another useful reference for displaying odds, with shared sources. Agreement from a downstream application is insufficient independent validation.

## Inspecting a reference pool (#33)

Open Details → Modifier pool. Prefix and suffix lists show minimum item level, affix, roll text, modifier group, tags and weight reliability. The list is a reference for ordinary modifiers before currency-specific rules. It never supplies probabilities or changes the existing crafting verdict. A normal item shows potential base tiers. On magic and rare items the resolver checks free sides and blocks occupied groups, including modifiers that add exclusion tags.

Use a matching item or Market patch and league. Absent scope shows an explicit preview using the supplied patch or the 1.0 reference. A disagreement, ambiguous tags, incompatible patch or conflicting observed affix stops resolution. League-specific revisions take precedence over general revisions. Both current sources are general. Neither proves special league mechanics.

### Sources and limits

| Reference | Revision | Base records | Positive eligibility rows |
|---|---|---:|---:|
| [1.0 export](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/pull/2725) | [732031f](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/732031fad4a21147c6f15c3d18cb553a32c1d537/src/Data) | 1,895 | 1,588 |
| [0.5.5 export](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/pull/2505) | [49e9392](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/49e93925dcb79024175c58d25befadab67b4dd44/src/Data) | 1,821 | 1,655 |

Reviewed 2026-12-17. Both exports cover 31 equipment classes. Records include special variants. Some have no matching ordinary affixes. A tier row is a source modifier ID, never a rank inferred from a copied roll. The first matching spawn tag determines eligibility. No numeric random weights were verified. The model keeps unknown, confirmed (including zero) and estimated values distinct. An estimate carries method, sample count and interval. The parent revision supplies provenance and reuse information.

GGG credits appear in the generated files. No redistribution of the raw exports or bulk normalized data is assumed. The package includes only curated boots reference facts as fallback. For a private local build, place the pinned ModItem.lua and the 26 base files named in tools/pool-reference.mjs together under a directory named by the full commit hash. Run `node tools/pool-reference.mjs <parent> <commit>`. The builder parses text without executing Lua. Put the resulting file under the local Savant profile as `pool-<commit>.json`. Only reviewed SHA-256 payloads load. SQLite retains each immutable revision independently, including while offline. No import replaces an existing record, personal observation, or price.

### Verification

On each snapshot, level 65 Rough Greaves expose 42 prefix tiers. Blood Span (Cinched Boots, level 79) excludes its four occupied groups and exposes 29 prefix and 68 suffix tiers. Magic boots with both sides occupied show no open slots. These checks cover eligibility only.

## Further database work

1. Build immutable snapshots offline. Index by game patch, data revision, base tags, action and variant, side, item level and modifier group. Include blocked groups, item restrictions, tier bounds, source revision, content hash, retrieval date and reuse permission. Keep raw third-party exports out of releases unless permission covers redistribution.
2. Keep membership and probability evidence distinct. A weight record needs method, estimate, uncertainty interval, sample count, provenance and status (unknown, inferred, verified, disputed or obsolete). Missing weight differs from a verified zero. Track explicit guarantees separately.
3. Validate complete eligible pools after exclusions and action rules. Check group selection, tier selection and within-tier roll distributions separately. The [0.5.0 update](https://poe2db.tw/us/Version_0.5.0) changed Greater Augmentation's floor, illustrating why patch-specific rules matter. Never normalize partial pools or assume equal odds.
4. Use #11 confirmed before/action/after events for prospective validation. Include failures, exclusions and repeated attempts, deduplicate rescans, quarantine uncertain identity and separate patches. Compare held-out outcomes and independent reference cases. Retain uncertainty until competing plausible distributions agree on the verdict.
5. Import approved snapshots in a transaction after schema and integrity checks. Preserve previous revisions for rollback. Bind outcomes to the snapshot used at evaluation. Reject an unknown patch or mismatched revision for probability advice. Regular builds perform no background reference downloads. No gameplay AI.

Action-specific pools and probability normalization belong to #38.

## Development knowledge builder (#34)

Run `npm run build:dev` for the private Windows package. Regular `npm run build` omits the acquisition worker. No package includes acquired exports. The private worker checks the latest [Path of Building PoE2 modifier export](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/commits/dev/src/Data/ModItem.lua) five seconds after startup if due, then checks hourly whether a day has elapsed. HTTP failures defer retries for at least an hour and respect longer provider limits. Currency updates remain manual.

The fixed repository, GitHub commit verification and explicit patch title identify eligible exports. GitHub verification alone grants no redistribution rights. A changed ModItem revision triggers a download of the supported base files at the same commit. Base-only edits await the next modifier export. Parse Lua as text locally. Check coverage and identity before activating. Keep changed or removed definitions within the same patch inactive for review. New patches stay separate. No probability estimates follow from these records.

The worker writes only to developer-pools.sqlite under the Savant data directory. Each manifest references hashed records. Recheck hashes before committing the new active revision in one transaction. Keep the previous selection on failure. Before upgrading an existing schema, make a sibling .bak and check its integrity and version. If recovery is required, close Savant, preserve the failed file and restore the checked backup with the matching application version. No player database migration is needed.

There is no upload path. Shared data will require server-side publisher authorisation and provenance validation before publication. Keep private reference material and player data local.

## Recipe checks for patch 1.0 (#42)

- [Bloodmarks](https://poe2db.tw/us/Bloodmarks) replace one selected ordinary suffix. One vial per item. The level 65 pool and [equipment families](https://conquestcapped.com/guides/path-of-exile-2/fractured-reforging/) bound the examples. Confirm the bench accepts the target, especially with desecration present. An example conveys no probability. An existing fracture blocks marking.
- [Abyss crafting](https://mobalytics.gg/poe-2/guides/abyss-crafting) informs the Preserved bone routes. Existing desecration blocks a second bone. The Well offers a choice after applying a bone. Echoes is optional and priced separately. A full item risks a random removal. The reveal and any retry need manual review.
- [Omen effects](https://poe2db.tw/us/Omen) and [side selection](https://timesaver.gg/blog/poe2-omen-of-whittling-guide) inform the expected loss. Compare required modifier levels within the requested side. Ties prevent isolated removal. The combined interaction requires confirmation of the single in-game highlight before use. Replacement stats remain random.
- [Double Exaltation](https://mobalytics.gg/poe-2/guides/ssf-crafting) compares two orbs of the same grade with one orb and one omen. Verify two compatible modifier groups and available slots. The difference in input spending equals one orb minus the omen. Separate rolls preserve the option to sell after a valuable hit. No resale value or expected profit follows from this comparison.
