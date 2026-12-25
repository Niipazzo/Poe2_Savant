# Quality bar

## Client compatibility

- Run `test/gameVersion.test.ts` for current production tags, update state, invalid timestamps, downgrade, different versions, league isolation and worker identity.
- Run `test/hotfix.smoke.test.ts` on Windows for missing evidence, live recovery without restart, invalidated tokens, manual rate isolation and a changed version family. Run `test/exchangeRefresh.smoke.test.ts` to preserve exchange access and raw capture when compatibility is unknown.
- Test a newer production tag against the same reviewed family and verify that rates and market signals stay version-specific. Exercise multi-page replay, history preservation, unchanged repeats, unrelated builds and unresolved modifiers in `test/storage.smoke.test.ts` and `test/hotfix.smoke.test.ts`.
- Run `test/reconciliation.test.ts` and `test/hotfix.smoke.test.ts` for base and build isolation, conditional items, explicit range and tier correction, contradictory evidence, restart and paste isolation. Verify 32×32 currency tiles and keyboard and pointer management through Favourites in `test/studio.spec.ts`.
- Check [ADR 0015](adr/0015-client-compatibility.md) before changing any build gate.

## General checks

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

## Application v2

Apply [ADR 0011](adr/0011-application-v2.md) and standard checks for each relevant change. Record expected and observed outcomes, fixture scope, commands and remaining exceptions. Use isolated synthetic profiles. The first seven phases precede desktop expansion.

- [ ] [#132](https://github.com/Niipazzo/Poe2_Savant/issues/132) · Compile and run a minimal offline consumer with no Electron, React, private imports or startup import ordering requirement. Return a serializable verdict, reasons, uncertainty, scope and evaluation identity. Reject malformed or unsupported requests and stale results. Test simultaneous evaluations, teardown, repeated startup and an incompatible release. Keep Studio inspection working.
- [ ] [#133](https://github.com/Niipazzo/Poe2_Savant/issues/133) · Run a clean catalogue without Ex. Exercise direct, inverse and indirect conversions, fees where supported, missing paths, conflicting rates, expiry and provider throttling. Return route, source, age and confidence. Round-trip presets and overrides with explicit units. Retire a reference and withhold affected advice until resolved. Historical amounts retain their original meaning. Reads and first launch make zero provider requests. Test eligible GGG refresh on restart, including persisted Retry-After and failure handling.
- [ ] [#134](https://github.com/Niipazzo/Poe2_Savant/issues/134) · Exercise create, correct, read and restart in isolation. Reject duplicate submissions, wrong item or league and stale writes. Preserve original evidence and local privacy. Test sparse, stale and contradictory evidence. Return uncertainty and Manual Review where warranted. A missing price cannot become zero or a Vendor verdict.
- [ ] [#135](https://github.com/Niipazzo/Poe2_Savant/issues/135) · Prove a profitable action with no recipe, risk veto, partial outcome evidence and conditional recovery. Return ingredients, upfront, expected and maximum spend, confidence and stop reasons. Change an orb, eligibility and costs through reviewed data. A confirmed removal disables dependent paths. Unsupported effects identify the entity and version and cannot produce advice.
- [ ] [#136](https://github.com/Niipazzo/Poe2_Savant/issues/136) · Reject mismatched identity, stale revisions and duplicate confirms without charging twice. Rescan after every manual step and verify spend, corrections and remaining budget after restart. Test pending steps, incompatible pins, retired resources and an interrupted write. Preserve original receipts and historical units. Never infer a completed game action.
- [ ] [#137](https://github.com/Niipazzo/Poe2_Savant/issues/137) · Apply a data-only build addition, nerf and ignore change. Check equipment fit and targets update while popularity alone never changes sale evidence. Reject tampered, unsupported or mismatched content and unsafe rollback. Preserve exclusions and user records. Report safe diagnostics. Verify settings migration and failure recovery.
- [ ] [#138](https://github.com/Niipazzo/Poe2_Savant/issues/138) · Run both 15-case matrices with public exports, deterministic fixture inputs and independent expected outcomes. Compare the archived v4 semantic results under matching scope. Explain intentional differences. Fail checks for private imports, leaked engine types, Node or Electron in a renderer, forbidden cycles and retired bridge use. Verify offline operation, stale replies and a clean no-Ex restart. Publish synthetic evidence.
- [ ] [#139](https://github.com/Niipazzo/Poe2_Savant/issues/139) · Test explicit shortcut opt-in, collision recovery, passive focus, dismissal, tray restore, monitor changes, scaling and restart. No unsolicited acquisition or game input. Render all four verdicts, pending and stale states, reasons and expanded evidence. Rapid rescans and closed windows cannot publish obsolete results or writes.
- [ ] [#140](https://github.com/Niipazzo/Poe2_Savant/issues/140) · Verify search, categories, favourites, explicit refresh, cooldowns and offline fallback. Display quote provenance, unsupported currencies and conversion failures. Enter a manual estimate and a sale, correct an observation and verify the resulting verdict across restart. Keep asking prices distinct. Exercise non-default accounting and display units.
- [ ] [#141](https://github.com/Niipazzo/Poe2_Savant/issues/141) · Compare rendered options and branch uncertainty to public results. Show a recipe-free recommendation, a blocked action, cost bounds and unknown probabilities without renderer calculations. Review a changed package, ignore a build and retire an action. Show the resulting fit and action changes and explain blocked activation without leaking private data.
- [ ] [#142](https://github.com/Niipazzo/Poe2_Savant/issues/142) · Exercise start, target, rescan, confirm, ignore, correct and stop through the UI. Reopen pending and completed sessions and verify duplicate prevention. Show actual versus estimated spend and preserved receipts across unit and league changes. An invalid pin or uncertain item requires review before spending.
- [ ] [#143](https://github.com/Niipazzo/Poe2_Savant/issues/143) · Use synthetic captures to test disabled startup, explicit enable and stop, shortcut conflict, recognition uncertainty, correction and duplicates. No game input or silent refresh. Verify local-only storage, redacted diagnostics and no player identifiers or screenshots in shared evidence. Rejected observations cannot influence advice.
- [ ] [#144](https://github.com/Niipazzo/Poe2_Savant/issues/144) · Run both 15-case matrices on unchanged binaries per run plus no-Ex, retired units, data-only build changes, unsupported operations, delayed replies and failed activation. Check rendered decisions and API results against independent expectations. Build from a clean locked checkout, inspect packaged contents, upgrade copied v4 and retired v1 profiles, relocate, restart and recover incompatible data. Verify privacy, offline operation, session history and no legacy dependency.

## Framework v5

Apply [ADR 0012](adr/0012-framework-v5.md) and [standard checks](#checks). Record commands, fixture identities, expected and observed outcomes and limitations. Use isolated synthetic profiles. Keep raw captures and player identifiers private.

- [ ] [#145](https://github.com/Niipazzo/Poe2_Savant/issues/145) · Compile a standalone consumer against package exports. Quote without an inspection and simulate a supplied item without a Studio session. Document versions, ownership, cancellation and typed errors. Reject incompatible contracts and keep the Application v2 client working.
- [ ] [#146](https://github.com/Niipazzo/Poe2_Savant/issues/146) · Use two synthetic providers through public exports against the same release. Equivalent observations must produce equivalent quotes with distinct provenance. Reject wrong scopes, malformed observations and unavailable providers. Verify offline startup, explicit refresh, throttling and teardown without network access.
- [ ] [#147](https://github.com/Niipazzo/Poe2_Savant/issues/147) · Run a fresh economy containing no bundled currencies. Check direct, inverse and indirect conversions, fees where supported, missing routes and stale or conflicting evidence. Change accounting and display units, retire a reference and restart. Withhold affected advice until resolved. Preserve original receipts and isolate historical aliases.
- [ ] [#148](https://github.com/Niipazzo/Poe2_Savant/issues/148) · Load equivalent reviewed data through both paths and compare identities, eligibility, exclusions and diagnostics. Verify a disjoint package inherits no bundled content. Reject duplicate identities, broken references, tampering and unsupported versions. Confirm failed replacement and rollback preserve exclusions and local records.
- [ ] [#149](https://github.com/Niipazzo/Poe2_Savant/issues/149) · On unchanged binaries add an action from existing effects, change costs, eligibility and weights, then remove its resource. Compare expected pools, routes, simulation and recommendations. Prove dependent recipes disappear, independent actions survive and a data-defined action can win without a recipe. Audit remaining named exceptions.
- [ ] [#150](https://github.com/Niipazzo/Poe2_Savant/issues/150) · Exercise a versioned operation and an item state outside the bundled prefix and suffix layout across acquisition, eligibility, simulation and manual rescan. Reject unknown operation versions with entity and version details. Keep uncertain outcomes explicit and prohibit executable package content.
- [ ] [#151](https://github.com/Niipazzo/Poe2_Savant/issues/151) · Swap two public strategies over identical observations. Assert hand-calculated amounts, uncertainty, reasons and the resulting change in craft economics. Keep asks, estimates and sales distinct. Test sparse, contradictory and stale evidence, corrections and unsupported units. Missing evidence cannot imply zero or Vendor.
- [ ] [#152](https://github.com/Niipazzo/Poe2_Savant/issues/152) · Change progression or budget targets, substitute modifiers, nerf one build and ignore another through reviewed data. Assert fit and target changes. Change popularity alone and prove no sale is created or repriced. Expose scope, provenance, confidence and freshness for optional demand input.
- [ ] [#153](https://github.com/Niipazzo/Poe2_Savant/issues/153) · Use a market-only release and a full release. Compare advertised capabilities, API calls and Studio availability. Direct calls must reject unsupported work before side effects. Retire a shared dependency across plans, pins and builds. Verify transitive exclusion through failed activation and rollback while retaining historical receipts.
- [ ] [#154](https://github.com/Niipazzo/Poe2_Savant/issues/154) · Preview affected identities, verify the approved digest and parent, then activate during a delayed inspection. Reject obsolete replies and writes and show one coherent new scope. Exercise interrupted activation, incompatible content, pending sessions and recovery after restart. Preserve confirmed exclusions and force Manual Review for unresolved state.
- [ ] [#155](https://github.com/Niipazzo/Poe2_Savant/issues/155) · Run isolated clients with different profiles, close one during a pending request and show the other continues. Verify cancellation, repeated close and no leaked subscriptions or workers. Enforce dependency boundaries with negative tests. Keep OS permissions in desktop adapters and domain decisions out of orchestration and renderer code.
- [ ] [#156](https://github.com/Niipazzo/Poe2_Savant/issues/156) · Replay both Application v2 matrices, then switch league and patch, all currencies, reference unit, equipment categories, actions and builds. Swap already available providers and strategies independently. Verify unchanged binary hashes. Compare rendered decisions and API results against independent expectations. Exercise delayed work, unsupported effects, removal, rollback and restart. Publish synthetic evidence including preserved receipts, limitations and live checks.

For the [replacement proof](framework-v5.md#exit-decision), run both existing 15-case matrices and the no-Ex fixture before the new disjoint release scenario. Record client, worker and package hashes before and after each unchanged-build run. Compare the public consumer with packaged Studio and independently calculated outcomes. Report real provider and gameplay checks separately.

## Decision checks

Apply the relevant checks to each [task](backlog.md). Keep [baseline controls](#framework-v5) reproducible. These are acceptance criteria for future implementation.

- Identify the [decision owner](adr/0013-decision-ownership.md#decision). Exercise equivalent SDK and hosted inputs. Compare intermediate values, scope, refusal reasons and final output against an independent expectation. For client boundaries, include a negative example that detects duplicated logic.
- Change a reviewed record without changing executable code. Withdraw it while a session is pending. Check dependants, delayed results, history and rollback. For new semantics, include an unsupported version.
- For activation, terminate a disposable process on each side of commit. Reopen twice and verify evidence, revision, exclusions, stale tokens and receipts. Keep user profiles untouched.
- For replacement proof, record binary hashes, fixture revisions and expected versus observed outcomes. Exercise a deliberate mismatch and a missing-evidence case. Document live player checks separately.

## Audit regression cases

These are required checks for the [audit follow-ups](backlog.md#audit-follow-ups). Keep the [two regressions reproduced at 59d7137](decision-verification.md#valuation-and-retirement) in the suite.

| Case | Independent expectation |
| --- | --- |
| Matching sale and As-is estimate of 40 in the same scope | Gross 40, deduction 4 at 10%, net 36. Neither path introduces a conflict. The original receipt stays 40. Compare confidence, reasons and incremental returns. |
| Conflicting, corrected or unconvertible evidence | Preserve a real conflict until resolved. A listing cannot settle it. Exclude superseded records and reject stale or unrelated conversion evidence. |
| Retire all nine IncreasedLife records in the seeded build fixture | Preview names Echo runner and Plain runner and explains why both lose eligibility. Resolve the candidate independently and compare identities. Exercise partial loss, an available substitute, unconfirmed omission and rollback. |
| Sequential removal and replacement | Change spawn tags and container occupancy. Compare legal targets, resulting state, spending, probability mass and stop reasons across consumers. Keep incomplete odds unknown. |
| Rename and withdraw an action | Preserve reviewed mechanics after a rename. Reusing the old name cannot restore retired behavior. Reject dispatch by display label or special ID in generic execution. |
| Patch preparation and provider changes | Replay the same permitted input twice, then correct one fact. Compare provenance, coverage, candidate differences and active state. A late reply cannot replace current evidence. |
| Legacy receipts in a new economy | Preserve historical amounts. Reuse an old label under a new ID, withdraw a conversion edge and verify that no implicit payment or budget conversion occurs. |

### Product regression cases

At 616bc63 both cases below failed in memory. Compare independent resolution with the public result and preserve the original active profile.

| Owner | Fixture | Required result |
| --- | --- | --- |
| [#178](https://github.com/Niipazzo/Poe2_Savant/issues/178) | Start with both runners. Change league, edit a life modifier label, action name and Echo popularity, retaining the old archetype and interactions. | Even with no missing record kinds, explain both losses and predict 2 → 0. Refresh dependencies and verify recovery. Include unchanged scope and scope-only changes. |
| [#179](https://github.com/Niipazzo/Poe2_Savant/issues/179) | On route.hit retire only action:chaos and remove index 2. Compare chaos with Perfect selected, chaos:Perfect and action:chaos:Perfect. | All selectors return the same five choices, costs, state and stop reason. The base stays unavailable. Repeat for a retired variant and input. |

For the first boots workflow, compare verified roll bounds with observed ranges, replay a missing exchange edge and a colliding label, and calculate the return of a multi-roll path independently including failed branches and foregone sale value. Confirm that a real rescan replaces predictions. Keep [player checks](application-v2-transition.md#player-checks) separate.

For shared decisions, deliberately change only confidence or the affected set while preserving the verdict. The comparison must fail. Record unsupported cases explicitly. Keep packaged and standalone controls from [the previous verification](decision-verification.md).
