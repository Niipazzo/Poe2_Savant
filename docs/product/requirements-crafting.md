# Item inspection, modifiers and crafting

R1–R39 · [Milestones and all requirements](requirements.md)

## Desktop application and item inspection

- **R1 (M1)** Distribute a single portable Windows executable — done when it launches on a clean supported Windows environment without separate dependency installation (verify: run).
- **R2 (M1)** Support configurable global inspection hotkeys — done when supported hovered equipment can be inspected using the configured shortcut (verify: run).
- **R3 (M1)** Support normal, magic and rare equipment, including crafting bases — done when representative items of each rarity are recognised correctly (verify: test).
- **R4 (M1)** Parse item properties, base, rarity, item level, modifiers, rolls, available affixes and restrictions — done when parsed results match verified item examples (verify: test).
- **R5 (M1)** Provide a dismissible desktop overlay and system tray controls — done when inspection, dismissal and settings access work without unnecessary gameplay interruption (verify: run).
- **R6 (M1)** Support English item text initially — done when representative English item samples are consistently interpreted and unsupported languages are identified (verify: test).
- **R7 (M1)** Restrict item acquisition to permitted, manually initiated inspection — done when no background clipboard inspection or continuous game monitoring occurs (verify: test).

## Item and modifier knowledge

- **R8 (M1)** Maintain a local catalogue of equipment bases and modifiers — done when inspected items can be matched against stored definitions (verify: test).
- **R9 (M1)** Record modifier groups, tags, affix classifications, tiers, roll ranges and eligibility where known — done when the relevant information is available for inspection (verify: test).
- **R10 (M1)** Determine available prefix and suffix capacity — done when results match verified supported item states (verify: test).
- **R11 (M1)** Identify conflicting and blocked modifiers — done when known incompatible modifiers are excluded from eligible outcomes (verify: test).
- **R12 (M2)** Maintain modifier spawn weights with source information and reliability classification — done when estimated and confirmed probabilities are distinguishable (verify: test).
- **R13 (M2)** Allow one active ruleset for the latest verified game version and league. Withhold affected advice when the current build is unverified — done when incompatible definitions cannot silently influence current calculations (verify: test).

## Automatic modifier discovery

- **R14 (M1)** Automatically capture previously unknown modifier lines during inspection — done when an unfamiliar modifier creates a persistent local observation without interrupting inspection (verify: test).
- **R15 (M1)** Preserve observed modifier values, item context, base, item level, rarity, league, patch and observation time where available — done when the captured record retains available evidence (verify: test).
- **R16 (M1)** Identify repeated observations of the same modifier. Equivalent item observations shall be deduplicated conservatively. Players may explicitly identify a distinct item. Uncertain identity shall not inflate evidence counts. — done when equivalent observations enrich an existing definition without creating redundant definitions or inflating counts through repeated scans of one item (verify: test).
- **R17 (M1)** Distinguish observed values from confirmed roll ranges — done when new observations update empirical ranges without inventing tier boundaries (verify: test).
- **R18 (M1)** Preserve analysis of recognised item properties when an unknown modifier is encountered — done when known information remains visible and affected recommendations are appropriately qualified (verify: test).
- **R19 (M2)** Provide a modifier review interface — done when users can inspect, classify, correct, merge or reject discovered definitions (verify: run).
- **R20 (M2)** Support validation of discovered modifiers against trusted knowledge sources — done when supported definitions can be promoted from observed to verified with recorded evidence (verify: test).
- **R21 (M2)** Detect observations inconsistent with existing definitions — done when unexpected values, eligibility or modifier combinations create reviewable discrepancies (verify: test).
- **R22 (M2)** Preserve local discoveries during knowledge updates — done when importing a newer knowledge package retains observations and surfaces conflicting definitions (verify: test).

## Crafting mechanics and simulation

- **R23 (M1)** Determine eligible crafting actions for supported item states — done when invalid actions are excluded and restrictions are explained (verify: test).
- **R24 (M1)** Support an initial set of validated crafting actions. The first end-to-end reference scenario shall use boots with a validated crafting strategy, including at least one successful outcome, one unsuccessful outcome and a stop condition. — done when the player can receive a meaningful next-step recommendation and inspect the resulting item (verify: run).
- **R25 (M2)** Model applicable crafting mechanics across the supported league — done when each supported mechanic has validated prerequisites, effects and restrictions (verify: test).
- **R26 (M2)** Support currency crafting, essences, omens, catalysts and other applicable specialised mechanics — done when their supported interactions produce valid resulting item states (verify: test).
- **R27 (M2)** Calculate modifier pools for individual crafting actions — done when eligible modifiers, excluded modifiers and known probabilities match independent reference cases (verify: test).
- **R28 (M2)** Simulate multi-step crafting sequences — done when every supported intermediate state can be inspected and subsequent actions reflect the new state (verify: test).
- **R29 (M2)** Include successful, unsuccessful and partially successful outcomes — done when expected results account for all represented outcome categories (verify: test).
- **R30 (M2)** Support conditional crafting paths — done when different outcomes can produce different recommended next steps (verify: test).
- **R31 (M2)** Distinguish deterministic results, estimated probabilities and unknown outcomes — done when insufficient probability data cannot produce an unjustified precise estimate (verify: test).
- **R32 (M2)** Maintain a crafting coverage catalogue. Validated coverage requires verified prerequisites, successful and unsuccessful outcome tests, applicable interaction tests and independent reference examples. Estimated probabilities retain their evidence classification. — done when every identified mechanic for a supported patch is classified as validated, partial or unsupported, with known limitations visible (verify: run).

## Crafting strategy intelligence

- **R33 (M1)** Maintain an initial curated library of crafting strategies — done when suitable inspected items match validated beginner strategies (verify: test).
- **R34 (M2)** Store strategy prerequisites, target modifiers, required resources, sequences, recovery paths, stopping conditions and sources — done when a complete strategy can be reproduced from its definition (verify: test).
- **R35 (M2)** Evaluate multiple viable strategies for the same item — done when alternative paths can be compared using consistent measures (verify: test).
- **R36 (M2)** Discover alternative paths through supported crafting mechanics — done when valid candidate sequences can be evaluated independently of curated recipes (verify: test).
- **R37 (M2)** Validate imported and discovered strategies — done when illegal actions or contradictory prerequisites prevent activation (verify: test).
- **R38 (M2)** Identify recovery opportunities after unexpected crafting results — done when a changed item can receive a different valid strategy (verify: test).
- **R39 (M2)** Explain why a strategy is applicable — done when the player can identify the relevant existing modifiers, restrictions and desired outcomes (verify: human).
