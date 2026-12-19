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
