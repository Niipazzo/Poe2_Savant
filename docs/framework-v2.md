# Framework v2

[GitHub milestone](https://github.com/Niipazzo/Poe2_Savant/milestone/3) · [Binding decision](adr/0007-framework-v2.md) · [Exit checks](quality.md#framework-v2)

## Starting point

Use `framework-v2` for this milestone. Its baseline is [6b14c09](https://github.com/Niipazzo/Poe2_Savant/commit/6b14c09), the combined tip of [Framework v1](framework-v1.md) through [PR #89](https://github.com/Niipazzo/Poe2_Savant/pull/89). All seven phase heads are in its ancestry. PRs #83–89 merged into framework-v1. PRs #99–102 merged into framework-v2.

The [v1 transition evidence](league-transition.md) covers synthetic scopes in a probe and a separate packaged check with a fixed release. The v2 goal is to make the same release change through the production framework in both clients. See the [offline workflow API](framework-api.md) for phase 1. [Release selection](release-manifest.md) covers phase 2. [Stable identities](stable-identities.md) covers phase 3. [Currency accounting](currency-service.md) covers phase 4. Phases 5–9 integrate directly into framework-v2. See the [transition evidence](framework-v2-transition.md).

## Delivery order

All nine phases are included at a58bca2. Follow the [v3 roadmap and current backlog](framework-v3.md) for subsequent work. Delivery to master is a separate decision.

| Phase | Feature | Existing requirements supported |
|---|---|---|
| 1 | [#90 · Run inspection and crafting workflows without Electron](https://github.com/Niipazzo/Poe2_Savant/issues/90) | R4, R7, R23, R56, R64–R68, R72 |
| 2 | [#91 · Adopt a verified release manifest and scope every snapshot](https://github.com/Niipazzo/Poe2_Savant/issues/91) | R13, R22, R54, R72, R76–R78 |
| 3 | [#92 · Enforce stable identities and retirement across all consumers](https://github.com/Niipazzo/Poe2_Savant/issues/92) | R3–R4, R8–R13, R20–R22, R76–R78 |
| 4 | [#93 · Use one currency service for every financial amount](https://github.com/Niipazzo/Poe2_Savant/issues/93) | R47–R48, R54–R55, R57–R59, R65, R73–R75 |
| 5 | [#94 · Unify crafting legality and outcomes across every consumer](https://github.com/Niipazzo/Poe2_Savant/issues/94) | R10–R12, R23–R32, R38 |
| 6 | [#95 · Load new recipes and competing strategies entirely from data](https://github.com/Niipazzo/Poe2_Savant/issues/95) | R30, R33–R39, R61, R63 |
| 7 | [#96 · Price equipment independently and evaluate crafting economics from evidence](https://github.com/Niipazzo/Poe2_Savant/issues/96) | R48–R54, R56–R63, R70 |
| 8 | [#97 · Apply build preferences and personal goals consistently](https://github.com/Niipazzo/Poe2_Savant/issues/97) | R40–R46, R53, R57–R58, R61 |
| 9 | [#98 · Prove expansion and provider changes on unchanged desktop and headless clients](https://github.com/Niipazzo/Poe2_Savant/issues/98) | R1, R13, R35, R47, R54–R56, R65, R72, R76–R79 |

## Backlog

Framework delivery precedes new product expansion. Preserve existing issue ownership, milestones and evidence. Independent fixes, privacy work and player verification can continue. Check implementation and open PRs before scheduling work on any existing ticket.

| Work | How to resume |
|---|---|
| #62 and [merged PR #75](https://github.com/Niipazzo/Poe2_Savant/pull/75) | The pushed version merged to master. Reconcile local changes separately and check compatibility with #90–#93 and #96 before promoting v2. |
| #63 and #46 | After #98 and the #62 review, deliver listing history with the sale-record foundation from #46. Keep full crafting history in #46. |
| #69, #64, #66, #45 | Check OCR quality before benchmarking. Benchmark against #62 after #63, then connect calibrated values to #96 through #66. Finish the comparison experience in #45. |
| #24, #30–#32, #48, #52 | Consume #93 across capture, exchange and optional providers. Keep external access subject to provider review. |
| #33, #35–#41, #72 | Check identity, eligibility and evidence against #91, #92, #94 and #96. Keep #36 deferred and estimated odds distinct from confirmed mechanics. |
| #42–#44, #58, #61 | Use #94–#96 for recipes, recovery, risk and recommendations. Recipe Studio and new collections retain their own scope. |
| #20, #29, #65 | Apply #97 to build preferences and player goals. Use #96 for valuation drift. |
| #18, #27, #67 | Preserve desktop preferences and Quick Scan as client work. Keep sharing separate, private by default and opt-in. |

## Review each phase

Identify the owner of the changing rule, the old paths retired, the contracts affected, and one fixture that would fail on the old behavior. Show the data change and actual decision, including reasons for abstention. Record any remaining named exception with the ticket that will remove it. Preserve useful styles and domain tests. The existing Electron app serves as the integration client while the framework becomes independently usable. A replacement UI is outside this milestone.
