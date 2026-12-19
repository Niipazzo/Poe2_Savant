# Framework v3

[Framework v4](framework-v4.md) now governs delivery order and backlog dependencies.

[Milestone 4](https://github.com/Niipazzo/Poe2_Savant/milestone/4) · [ADR 0008](adr/0008-framework-v3.md) · [Exit checks](quality.md#framework-v3)

## Starting point

Branch `framework-v3` starts at [a58bca2](https://github.com/Niipazzo/Poe2_Savant/commit/a58bca27f3b5173c7e48212ae4103cfcdc673c61), including all seven v1 and nine [v2 phases](framework-v2.md). The [v2 replay](framework-v2-transition.md) is the baseline. See the [Windows transition evidence](framework-v3-transition.md) for the implementation and its limits.

## Delivery order

Phases #103–#111 build on their predecessors on the combined framework-v3 branch. Integrate verified work directly into this branch. Keep master promotion separate. Preserve the desktop for regression testing, reusable styles and domain tests. Defer replacement UI until the client contracts pass #111.

| Phase | Feature | Supports | Required change |
|---|---|---|---|
| 1 | [#103 · Activate independent knowledge packages for the latest verified release](https://github.com/Niipazzo/Poe2_Savant/issues/103) | R13, R76, R78 | Allow complete reviewed catalogues and explicit capability requirements. |
| 2 | [#104 · Separate active identities, confirmed retirements and history](https://github.com/Niipazzo/Poe2_Savant/issues/104) | R8, R54, R65, R78 | Allow confirmed retirements to leave active content entirely. |
| 3 | [#105 · Convert scoped monetary amounts across configurable routes](https://github.com/Niipazzo/Poe2_Savant/issues/105) | R47, R54, R65 | Support arbitrary registered units with bounded routes and explicit evidence. |
| 4 | [#106 · Execute composed actions through one crafting rules contract](https://github.com/Niipazzo/Poe2_Savant/issues/106) | R23, R24, R30 | Share legality, state changes, costs, risks and outcomes. |
| 5 | [#107 · Migrate named crafting exceptions and recommendation preferences](https://github.com/Niipazzo/Poe2_Savant/issues/107) | R23, R24, R37 | Move these decisions to reviewed definitions or reusable capabilities. |
| 6 | [#108 · Generalise rarity, modifier slots and item relationships](https://github.com/Niipazzo/Poe2_Savant/issues/108) | R4, R8, R23 | Define transitions, capacities and restrictions through verified class rules. |
| 7 | [#109 · Value simulated outcomes through the production pricing workflow](https://github.com/Niipazzo/Poe2_Savant/issues/109) | R48, R56, R65 | Value actual and hypothetical items with the same evidence policy. |
| 8 | [#110 · Expose complete decision workflows to interchangeable clients](https://github.com/Niipazzo/Poe2_Savant/issues/110) | R4, R56, R65, R72 | Share offline inspection, conversion, valuation, simulation, ranking, explanations and session contracts. |
| 9 | [#111 · Prove a cross-patch transition and profitable craft on unchanged clients](https://github.com/Niipazzo/Poe2_Savant/issues/111) | R13, R56, R72, R76, R78 | Verify predeclared decisions through production contracts. |

## Backlog

Framework delivery precedes new product expansion. Keep existing ownership, milestones and evidence. Continue independent fixes, privacy work and player verification. Check merged work before resuming an open ticket. The following order applies where previous milestone notes differ.

| Work | Dependency and scope |
|---|---|
| #62 and merged PR #75 | Reconcile separate local edits with master before integration. Verify compatibility with #103–#105 and #109. |
| #46 and #63 | Deliver a sale-record foundation from #46 and review #62 before listing history in #63. Preserve corrections and historical currency identities. |
| #69 → #64 → #66 → #45 | Check capture quality and finish #63 before benchmarking against #62. Feed calibrated evidence into #109 via #66. Use #110 to present comparisons. Framework acceptance uses synthetic observations independently of model training. |
| #24, #30–#32, #48, #52 | Use #105 for conversions and #110 for evidence adapters. Respect provider permissions. Check #52 before extending #58 market advice. |
| #33, #35–#41, #72 | Apply #103–#108 to identity, evidence and mechanics. Keep #36 deferred. Separate estimated rates from confirmed odds in #109. |
| #42–#44, #58, #61 | Use #106–#110 for recipes, recovery, risk and next steps. Keep practical guidance separate from profitability. |
| #20, #29, #65 | Apply #108–#110 to goals and valuation. Never infer prices from adoption. |
| #18, #27, #67 | Preserve desktop preferences and Quick Scan as client work. Keep sharing separate and opt-in. |

## Phase review

Identify the contract owner, duplicate paths removed, remaining exceptions and their follow-up tickets. Record the data change, independently expected result, observed result and safe failure. Include evidence of any migration and recovery before changing durable data. Do not mark a product requirement complete solely because its supporting framework phase passed.
