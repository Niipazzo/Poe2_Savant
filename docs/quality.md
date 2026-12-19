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
