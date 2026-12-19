# Framework v4

[Application v1](application-v1.md) now governs desktop work and backlog order. Preserve this framework baseline for comparison.

[Milestone 5](https://github.com/Niipazzo/Poe2_Savant/milestone/5) · [ADR 0009](adr/0009-framework-v4.md) · [Exit checks](quality.md#framework-v4)

Branch `framework-v4` starts at [e99432b](https://github.com/Niipazzo/Poe2_Savant/commit/e99432bd94f1e603df59d1a190711994e352baff), including all nine [v3 phases](framework-v3.md). The [v3 replay](framework-v3-transition.md) is the baseline. See the [Windows results and implementation limits](framework-v4-transition.md).

## Delivery order

The combined branch includes #112–#121. Use the [client API](framework-api.md) and [knowledge contracts](active-knowledge.md#framework-v4-contracts) for new work. Keep master promotion separate.

| Phase | Supports | Required outcome |
|---|---|---|
| [#112 · Enforce framework boundaries in automated checks](https://github.com/Niipazzo/Poe2_Savant/issues/112) | R13, R76 | Check domain imports, content dispatch, money arithmetic and client decisions in the normal verification command. |
| [#113 · Validate versioned mechanical capabilities before activation](https://github.com/Niipazzo/Poe2_Savant/issues/113) | R13, R76, R78 | Declare versioned inputs, effects, failures and compatibility for trusted operations. Keep packages declarative. |
| [#114 · Migrate bundled crafts to the independent package contract](https://github.com/Niipazzo/Poe2_Savant/issues/114) | R23, R24, R37 | Express supported essences, omens, marks, removals and reveals with reviewed data and shared operations. |
| [#115 · Make market consumers independent of currency and provider](https://github.com/Niipazzo/Poe2_Savant/issues/115) | R47, R54, R65 | Use one scoped conversion policy for market, crafting, valuation and display. Configure reference units and allowed routes. |
| [#116 · Generalise item containers and relationships](https://github.com/Niipazzo/Poe2_Savant/issues/116) | R4, R23, R24 | Let supported item families define container identity, capacity, restrictions and relationships through validated rules. |
| [#117 · Share execution across preview, simulation, search and recovery](https://github.com/Niipazzo/Poe2_Savant/issues/117) | R23, R24, R37 | Use one transition result for eligibility, state, costs, probability coverage, protections and stops. |
| [#118 · Support interchangeable valuations with explicit uncertainty](https://github.com/Niipazzo/Poe2_Savant/issues/118) | R48, R56, R65 | Value observed and simulated states through one contract with scope, source, confidence, range and failure reason. |
| [#119 · Evaluate multi-step craft, recovery and stop decisions](https://github.com/Niipazzo/Poe2_Savant/issues/119) | R48, R56, R65 | Compare selling now, continuing, recovering and stopping under explicit risk and search limits. |
| [#120 · Move complete decision workflows behind the framework API](https://github.com/Niipazzo/Poe2_Savant/issues/120) | R4, R56, R65, R72 | Share inspection, evidence selection, planning, ranking, explanation and session workflows. Keep I/O behind adapters. |
| [#121 · Prove data-only migration and isolated mechanic extension](https://github.com/Niipazzo/Poe2_Savant/issues/121) | R13, R56, R72, R76, R78 | Run the full roadmap graduation matrix on packaged Windows and headless clients. Record expected results before execution. |

## Graduation matrix

Record inputs and expected decisions independently before execution. Use permitted offline fixtures through production interfaces. The following two experiments answer separate questions.

### A. Content changes on unchanged clients

1. Hash the packaged Windows app, headless client, workers and helper artifacts. Establish baseline decisions and confirm a historical expense.
2. Replace the whole catalogue on a new verified patch. Retire multiple crafting inputs, rename surviving currencies and reject rollback that would restore exclusions. Confirm history is readable and the unmatched build blocks advice.
3. Replace the reference currency and switch between two supported provider adapters. Compare amounts, routes and uncertainty. Exercise conflicts and stale evidence.
4. Introduce a new category and a third modifier container. Change capacity and compose an action from existing operations. Compare legality, cost and stops across consumers.
5. Ignore the former leading build, reduce another build's influence and introduce a competing preference. Confirm ranking changes without changing mechanical odds or observed prices.
6. Change reviewed probabilities and sales. Check a different profitable multi-step plan against hand calculations. Demonstrate Sell, Craft and Manual Review, including a missing outcome and a risk veto.
7. Compare both clients' returned decisions, alternatives and reasons directly. Recheck hashes. No recompilation, injected decisions or helper-side reconstruction.

### B. New behaviour with an isolated rebuild

First demonstrate rejection of a fixture requiring an unsupported operation. Add that operation, registration, contract tests and fixture definitions. Record the diff and new hashes. Run the new case through both clients and repeat A. Changes to unrelated engines or clients fail this experiment.

## Backlog

This order supersedes older dependency notes. Preserve product milestones, acceptance criteria and private evidence. Check merged work before resuming open issues. Independent fixes, privacy work and player verification can continue. Keep training and live providers outside framework acceptance.

| Product work | Integration order |
|---|---|
| #1–#12 | Retain regression coverage. Review merged work before reopening implementation. Use #120 for client decisions. |
| #62 and merged PR #75 | Reconcile separate local edits with master before integration. Use #115 and #118. Keep asks separate from sales. |
| #46 → #63 | Establish realised sales and corrections first. Review #62 before listing history. Use #115, #118 and #120. |
| #69 → #64 → #66 → #45 | Check capture quality and finish #63 before benchmarking against #62. Supply calibrated evidence to #118, compare paths via #119 and render #120 results. |
| #24, #30–#32, #48, #52 | Use #115 for rates and #120 for client access. Verify permissions and #52 capture quality before extending #58. |
| #33, #35–#41, #72 | Use #113–#117 for mechanics, item rules and shared execution. Keep #36 deferred and estimated hit rates distinct from confirmed odds. |
| #42–#44, #58, #61 | Use #114–#120 for recipes, recovery, risk and next steps. Separate practical guidance from financial advice. |
| #20, #29, #65 | Use #116 and #118–#120 for goals and valuation. Never infer prices from adoption. |
| #18, #27, #67 | Preserve preferences and Quick Scan as client concerns. Keep dataset sharing separate and opt-in. |

Self-approved scheduling choice — retain existing product milestones and add dependencies in place so the new milestone measures only the ten consolidation phases.

## Predeclared replay expectations

Keep the original baseline, league, strategy, retirement and rollback checks. On the Relic fixture the primary container holds Spark or Shade. Only an occupied primary opens the Glow container. Sell now for 40 Moon Coin. Light costs 10 and Heavy costs 20. Both roll Spark at 75% (sale 130) or Shade at 25% (sale 10). Only Light declares the recovery option. After Shade pay another 10 for Glow and sell for 90. Missing recovery evidence requires Manual Review.

Expect Light to earn 120 − 40 − 12.5 = 67.5 with maximum cost 20 and zero loss risk. Heavy earns 40 with 25% loss risk. Repeat through the alternate adapter. The finished Glow item should return Sell. The extension adds a level 2 distractor and a level 1 ceiling to each operation. Reject it before installing the handler. After rebuilding, the distractor must stay excluded and the numerical results must agree.
