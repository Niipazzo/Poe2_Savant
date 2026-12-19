# Quality bar

- [ ] Known item samples produce correct parsing results — check: maintain a verified regression collection across supported equipment classes.
- [ ] Financial calculations account for failed outcomes, expenditure and immediate sale value — check: compare against independently calculated examples.
- [ ] Crafting operations respect validated modifier eligibility and restrictions — check: execute positive and negative mechanic reference cases.
- [ ] Uncertain information cannot cause an unjustified Vendor verdict — check: exercise unknown, incomplete, sparse and stale data scenarios.
- [ ] Ordinary gameplay consumes zero AI tokens — check: monitor AI calls during a complete crafting session.
- [ ] Fresh cached information prevents redundant provider requests — check: measure requests across repeated inspections.
- [ ] Local discoveries and crafting history survive upgrades — check: run migration and executable replacement scenarios.
- [ ] Real-world recommendations are reviewed against independently assessed player equipment — check: compare verdicts, estimates and crafting strategies with a curated validation set.

## Responsive analysis

Savant shall present available local information immediately and perform expensive analysis asynchronously. Preliminary results must be visibly distinguished from completed recommendations. Performance targets shall be benchmarked against a documented reference environment.

- [ ] Delay expensive analysis during an inspection. Verify local information appears immediately and the preliminary state is visibly distinct from the completed recommendation.

The following targets are provisional. No measurements are reported here.

| Metric | Target | How to check |
|---|---:|---|
| Cached inspection | p95 ≤ 250 ms | Time repeated inspections with fresh cache entries. |
| Uncached local inspection | p95 ≤ 1 s | Time repeated local inspections with no cached results. |
| Initial crafting analysis | p95 ≤ 3 s | Time repeated runs until the first crafting analysis appears. |
| Idle CPU | < 1% | Monitor CPU usage across Savant processes while idle. |
| Idle RAM | ≤ 300 MB | Measure combined memory use across Savant processes while idle. |
| Parsing accuracy for supported items | ≥ 99% | Compare parsed items with verified regression samples. |
| Incorrect Vendor verdicts on protected validation examples | 0 | Count false Vendor verdicts across the protected examples. |
| AI tokens during ordinary gameplay | 0 | Monitor token use throughout a gameplay session. |

## Checks

- [ ] Full build produces no warnings. Run the build once configured in `agent/test.md`.
- [ ] All unit tests pass. Run the unit suite in `agent/test.md`.
- [ ] Search tracked files for secrets, tokens and connection strings. Expect none.
- [ ] Compare known crafting examples against independent calculations including losses and forgone sale value.
- [ ] Inspect an item with insufficient evidence. Expect Manual Review and a reason.
- [ ] Repeat an inspection with fresh cached observations. Verify zero redundant requests.
- [ ] Replace the portable EXE on a clean Windows test installation after saving a session. Verify preferences and session survive.

## Framework v1

Use synthetic knowledge and the same executable for both league snapshots. Record the executable hash, snapshot revisions and observed results. See [phase 7](https://github.com/Niipazzo/Poe2_Savant/issues/82) and the [offline transition evidence](league-transition.md).

- [ ] Add a currency and composed action, change weights, remove an orb and base, nerf one build and disable another. Verify the executable hash stays unchanged.
- [ ] Compare scan, conversion, legal actions, simulation, recipes, route recommendations and valuation before and after restart. Confirm dependent content disappears and unrelated options survive.
- [ ] Reject stale worker replies, incompatible rollback and partial imports. Verify Manual Review for affected unknowns and unchanged historical spending and evidence.
- [ ] Run the standard checks above and record exceptions. No gameplay automation or live provider access is required for these fixtures.

## Framework v2

[ADR 0007](adr/0007-framework-v2.md) applies to each phase. Record the scope, input, expected result and observed result for each check. See [transition evidence](framework-v2-transition.md) for [#98](https://github.com/Niipazzo/Poe2_Savant/issues/98).

- [ ] Run the shared workflows headlessly without Electron or React. Confirm both clients enforce the same exclusions, financial protections and player choices.
- [ ] Use unchanged packaged desktop and headless artifacts. Record SHA-256 for executables, bundles, workers, manifests and active knowledge. Activate two approved synthetic releases through the ordinary production loader. Include a league-only change and a build change. Reject test-only release substitution.
- [ ] Add a class, base, currencies, accounting unit, composed action, entirely new recipe ID, competing strategies and build archetype through reviewed data. Change weights, retire a mechanic and invalidate an interaction. Verify a personal target and blocked pin survive.
- [ ] Switch between two prebuilt provider adapters using equivalent offline evidence. Compare prices, conversion routes, confidence, simulation outcomes, eligible choices, ranking and explanations across clients. Check a priceable item with no crafting strategy.
- [ ] Verify insufficient evidence yields unknowns or Manual Review. Exercise failed activation, stale workers, incompatible and compatible rollback and restart. Confirm retired advice stays excluded and historical costs, observations and corrections remain unchanged.
- [ ] Record static, unit, smoke, desktop and Windows build results. Document manual checks and limitations. No game automation, live provider access, distribution or release is required.

## Framework v3

Apply [ADR 0008](adr/0008-framework-v3.md) and the [phase criteria](framework-v3.md). Record expected results before running the final replay.

- [ ] #103–#104 · Change patch and replace the whole approved catalogue without a compiled seed dependency. Test rename, confirmed deletion, partial omission, invalid imports, rollback and historical integrity.
- [ ] #105 · Check a three-leg route, conflicting and stale legs, liquidity, cycles, bounds and historical money across two providers.
- [ ] #106–#108 · Exercise sequential effects, protected rolls, unknown odds, a new rarity and asymmetric slots. Compare legality, consumed inputs, outcomes, recovery and stop reasons across consumers. Rename and retire ingredients.
- [ ] #109 · Through normal evidence inputs, compare two paths against selling. Sale 40, cost 10 and outcomes 130 at 75% or 10 at 25% give expected end value 100, net profit 50 and loss risk 25%. Check risk vetoes, missing outcomes and strategy-free valuation.
- [ ] #110 · Compare returned decisions directly. Reject stale replies. Keep blocked choices visible and preserve confirmations and corrections after restart.
- [ ] #111 · Use unchanged Windows and headless artifacts across patches. Record SHA-256 identities, package revisions, sources, decision matrix, static checks, unit, smoke, desktop and build results and limitations. Require Craft, Sell and Manual Review without helper-side decision reconstruction, injected outcome tables or release substitution. Keep live access and publication outside the fixture.

## Framework v4

See the [recorded Windows run](framework-v4-transition.md) for phase evidence and remaining limits. Recheck these criteria when changing a contract.

Apply [ADR 0009](adr/0009-framework-v4.md) and the [graduation matrix](framework-v4.md#graduation-matrix). Record expected and actual results, migration or rollback evidence for durable changes, and remaining exceptions with owners. Framework checks alone do not complete product tickets.

- [ ] #112 · Fail seeded violations of each rule with file, location and reason. Allow labels in content, fixtures and adapters. Inventory legacy exceptions with owners and removal phases. Reject additions and expired exceptions. Run against v3 as a baseline.
- [ ] #113 · Activate two definitions reusing the same operation. Reject unknown versions, bad arguments and conflicting dependencies atomically. Verify rollback preserves exclusions and history. Block current advice when the installed game no longer matches.
- [ ] #114 · Compare bundled and independent fixtures for legality, cost, odds, warnings and recovery. Account for every supported legacy case. Rename and retire inputs with data alone. Remove programsOnly forks and name-based advice. Keep confirmed history readable.
- [ ] #115 · Remove the original reference and change bridges. Verify identical amounts and routes across consumers and two equivalent adapters. Reject stale, conflicting, illiquid and out-of-scope quotes. Preserve actual spend across later rate changes.
- [ ] #116 · Introduce a third container and conditional capacity through data. Check parsing, legality, simulation and valuation agree on the resulting state. Reject cycles, overflows and incompatible relationships. Preserve existing item and historical session interpretation.
- [ ] #117 · Run a composed removal and addition through each consumer. Compare intermediate states, consumed inputs and recovery choices. Block illegal intermediate states and protected losses. Unknown odds stay unknown. Stop at mandatory rescans without double charging.
- [ ] #118 · Compare exact sales and a bounded range estimate on variable rolls. Distinguish asks, sales and user estimates. Verify fallback ordering. Reject stale or incompatible evidence. Missing material bounds force Manual Review. Build popularity cannot supply a price.
- [ ] #119 · Hand-calculate a branching two-step fixture including a miss, recovery cost and forgone sale. Check ranking, expected profit and loss probability. Change risk tolerance to reverse the decision. Verify cycles, truncated search, required rescans and missing probabilities cannot produce unjustified profit.
- [ ] #120 · Run identical inputs through desktop and headless clients. Compare alternatives, reasons, uncertainty, costs, blocked pins and suggested steps directly. Reject delayed results after scope changes. Preserve manual confirmations and corrections after restart. Remove duplicate client decisions.
- [ ] #121 · Verify unchanged hashes across content, build, currency, adapter and profitability changes. Compare returned decisions and safe failures without helper calculations. In a separate rebuild add one previously unsupported operation. Audit the diff for unrelated engine or client changes and repeat regression checks.

For #121 publish the reproducible commands, artifact identities, package revisions, adapter sources, independent calculations, client results, static checks, unit, smoke, desktop and build results, and remaining limits. Keep private captures out of evidence.

## Application v1

Apply [ADR 0010](adr/0010-application-v1.md) and the [parity and retirement rules](application-v1.md#parity-and-retirement). Run relevant standard checks per phase. Record expected and observed behaviour, package boundaries, offline fixtures and remaining gaps. Use isolated synthetic data for shared evidence.

- [ ] #122 · Build and inspect offline from Node without Electron or a live provider. Demonstrate a packaged reference client still starts with an isolated profile. Fail automated checks for a renderer deep import, domain access to Electron or SQLite and a circular package dependency. Preserve v4 boundary fixtures and locked builds.
- [ ] #123 · Compile a minimal non-Electron client using public exports alone. Round-trip results through serialization without internal views, storage handles or callbacks. Cover a profitable action without a recipe, conditional recovery with its trigger, provenance, uncertainty, missing evidence and blocked pins. Unsupported versions fail explicitly.
- [ ] #124 · Launch a packaged shell offline with a temporary profile. Confirm no privileged renderer APIs, automatic refresh or background game input. Reject unknown commands and invalid payloads. Rescan during delayed work and close a window mid-request. Discard stale successes and failures, release resources and prevent duplicate writes on restart.
- [ ] #125 · Show all four verdicts with text and non-colour cues plus confidence, prices, warnings and expandable reasons. Distinguish pending, stale, unsupported and empty states. Check keyboard focus, contrast, long labels and Windows scaling at 100% and 150%. Record synthetic examples and keep calculations out of components.
- [ ] #126 · Exercise keyboard navigation, hotkey collision, focus return, repeated invocation and single-instance behaviour. No game action or automatic item acquisition occurs. Verify placement after monitor removal and scaling changes, persistence after restart and recovery from an off-screen position.
- [ ] #127 · Round-trip all risk profiles and overrides. On a clean fixture without Exalted Orbs choose a verified available reference or request a choice. Verify a usable conversion and decision. Upgrade an existing profile, then retire its reference. Explain unresolved thresholds and withhold affected advice until resolved. Never silently reinterpret values. Verify recovery after failed migration.
- [ ] #128 · Load a compatible package offline. For an unsupported operation report the entity, effect, version and reason without exposing paths, credentials or player data. Verify tampering, mismatched build, failed activation and rollback preserve evidence and exclusions. Stale rules cannot advise current play.
- [ ] #129 · Render Craft with ingredients, recovery trigger and mandatory rescan without requiring a recipe. Show Sell, supported Vendor and Manual Review fixtures. Missing bounds or unknown prices never imply zero. Verify rapid rescans, unsupported items, stale evidence and offline operation. Display framework explanations unchanged and keep actions manual.
- [ ] #130 · Repeat ordinary and ceiling-extension matrices on unchanged binaries per run. Compare verdicts, alternatives, costs, recovery triggers, confidence, reasons and blocked pins including a changed reference and risk veto. Verify restart, corrections, offline use, unsupported capabilities, out-of-order replies and profile recovery. Publish synthetic evidence and resolve unexplained differences before retirement.
- [ ] #131 · Build from a clean checkout and launch, inspect, dismiss, restart, relocate and upgrade a copied v4 profile. Verify settings, knowledge, receipts, corrections and sessions survive. Demonstrate recoverable incompatible migration, rerun contract and desktop checks without legacy dependencies and document remaining product gaps with owners. Keep the v4 branch available.
