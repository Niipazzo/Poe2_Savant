# Framework v4 Windows verification

[Roadmap and expectations](framework-v4.md#predeclared-replay-expectations) · [Replay runner](../tools/transition.cjs) · [Decision matrices and SHA-256 identities](evidence/framework-v4.json)

## Scope

The Windows and Node clients consumed approved synthetic releases, two representations of exchange observations and local sale records. Each replay used a fresh private profile, a simulated Steam library and the unsigned production build's unpacked executable. The runner compared returned results directly before recording one shared projection per case. The seven artifact hashes cover the executable, app archive, workers, Node runtime, Node client and fixture kit. Compare hashes within each run. Profile-dependent context and snapshot identities can differ between runs.

## Results

TypeScript, ESLint, boundary checks and Prettier passed. The Windows run passed 312 unit tests, 53 smoke tests and six Playwright desktop tests. Both the unsigned portable build and unpacked development build completed. The packaged replay and desktop tests used isolated profiles under the project temporary directory. The smoke and desktop suites used the existing production compilation with the flags listed below.

| Exercise | Observed result |
|---|---|
| Baseline and league-only transition | Manual Review, old pin unavailable, original cost 7 and correction to 8 retained. |
| Independent strategy and provider change | Two Dawn Dust cost four Moon Coin. The same choice, unknown tier odds and currency route survive the provider switch. |
| Build and label revisions | Ignore the former leader, change the nerf factor, activate the competing build and change the dust label. Target weight rises from 5 to 6. Compatible rollback restores 5. |
| Retirement and failed updates | Retire the action and two fixture currencies. The replacement strategy remains active after rejected rollback and invalid replacement. The original observation remains readable. |
| Independent patch | The new Relic class accepts a primary roll and then a conditional Glow roll. The accounting unit is Moon Coin. |
| Incomplete evidence | Missing Shade or missing recovery sale produces Manual Review. |
| Complete evidence | Light earns 67.5 on expected spend 12.5 with a maximum cost of 20 and zero loss risk. Heavy earns 40 with 25% loss risk. Both provider formats agree. The completed Glow item returns Sell at 90. |
| Risk veto | Equal weights and sales of 200, 10 and 25 make both stop paths profitable, at 55 and 45. A 50% loss probability exceeds the Balanced limit. Sell the original for 40. |

## Isolated extension

The pre-extension build at dc871d9 rejected a catalogue declaring ceiling version 1. Its export was empty and its status required Manual Review. The regular recovery fixture passed before the extension. The [isolated change](https://github.com/Niipazzo/Poe2_Savant/compare/844c641...3733fd9) adds validation and registration in actionPrograms, eligibility filtering in actionPools and tests. No client, storage or pricing changes were needed for the new operation. Subsequent commits tightened technique selection, regression tests and optional guidance.

At f700aa3 the ordinary and extended runs each passed 15 scenarios without changing any artifact during the run. The extension adds a level 2 modifier outside the reviewed denominator. The level 1 ceiling excludes it before probability calculation. Both runs select the same profitable and risk-limited decisions.

## Reproduction

Use an isolated Windows checkout under the project's temporary directory with TEMP and TMP set there. Install locked dependencies. Run these commands in PowerShell, allowing each to finish before rewriting dist.

~~~powershell
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build -- --config.compression=store
node tools/transition.cjs
$env:CEILING = "enabled"
node tools/transition.cjs
Remove-Item Env:CEILING
npm run test:smoke -- --maxWorkers=2 --testTimeout=90000 --expect.poll.timeout=20000
npm run test:e2e -- --timeout=150000
npm run build:dev
~~~

For the negative experiment use the dc871d9 client build with the v4 runner and CEILING set to reject. The runner writes its private profile path to the first line. Only the synthetic comparisons, release identifiers and hashes belong in the repository.

## Limits

- These checks do not establish live patch accuracy, provider permissions, clean-machine installation or signed distribution.
- The lint checks detect specified syntax patterns. Other forms of semantic coupling still need code review. The tracked exception list is empty.
- Reviewed classes select families of trusted equipment handlers. Their specific recipe templates and vocabulary still live in code. The current item parser still uses prefix and suffix syntax. A new mechanic or input grammar can require a handler change.
- The economic planner considers one reviewed follow-up on one outcome. Longer chains are rejected. Unknown recovery evidence or a nontrivial range forces Manual Review. The range provider contract is available to adapters. The local store supplies exact sales.
- Electron remains a regression client. Its process still owns local I/O, scheduling and presentation. Replacement UI and promotion to master are separate decisions.
