# Offline league transition

On 2026-12-19, [phase 7](https://github.com/Niipazzo/Poe2_Savant/issues/82) ran against framework-v1 phases 1–6 on Windows x64. Both fixture leagues use build 27491293 and patch 1.0. No live market or game was involved.

The results below are historical. The current [production manifest check](release-manifest.md#Evidence) supersedes the v1 descriptor substitution.

## Scope and reproduction

[The v1 smoke test](https://github.com/Niipazzo/Poe2_Savant/blob/6b14c09/test/transition.test.ts) compiles [the probe](../test/leagueProbe.ts) and storage worker once. It starts a fresh process for every observation using Electron in Node mode. The test substitutes a local JSON file for [the release descriptor](../src/release.ts) in the probe only. Desktop builds still use their pinned release. This exercise covers framework decisions across two synthetic leagues. It does not activate a new live league or test automatic release detection.

Run the repository smoke suite in a clean temporary Windows checkout after npm ci. To retain expected and actual decisions, set SAVANT_TRANSITION_REPORT to a private absolute JSON path under the project temp directory before running npm run test:smoke. The fixture discards its temporary profile. Review the report alongside the test assertions. Hashes below identify this run. Timestamps, executable versions or bundler changes can alter hashes across runs.

## Expected and observed decisions

Every observed result below matched the predeclared assertion. Prices are synthetic Ex amounts. The price and manual review checks use a separate Rare scan from the Magic crafting example.

| Check | Fixture A | Fixture B |
|---|---|---|
| Magic boots with speed and fire resistance | Regal Orb | Dawn Rite, a rarity upgrade followed by one addition |
| Conversion and ranked cost | Regal Orb 2, Dawn Dust absent | Dawn Dust 3, retired Regal Orb unavailable even in a digest containing it |
| Recipe, simulation and route search | Regal upgrade and side choices available | Dawn Rite available, retired inputs absent from matched recipes, actions and routes |
| Cold resistance tiers | Confirmed weight 10, branch present | Confirmed zero, branch absent |
| Fit points | Echo runner 8, Plain runner 2 | Echo runner 4 after a 50% nerf, Plain runner ignored |
| Iron Greaves with a 50 Ex sell estimate | Recognized, Sell | Removed, Manual Review |
| Rough Greaves with the same estimate | Sell | Sell |
| Missing valuation or incomplete odds | Manual Review, unknown probability | Manual Review, unknown probability |

An incomplete replacement carrying confirmed removals was quarantined. The orb and base immediately stopped contributing advice. A full replacement activated B and a clean restart reproduced its results. The evaluator rejected a stale A reply with the same token. A second partial import and an incompatible rollback to A left B active. Renaming the action in a compatible follow-up snapshot worked. Rolling that change back restored B without restoring Regal. Spending remained 2 Ex and the stored session and original market digest retained the same combined hash.

## SHA-256 evidence

| Artifact | Digest |
|---|---|
| Electron executable throughout | 89157408c8918e4fcc7377747d164d3ab9701a6367a95d2e196e24decfdfd801 |
| Probe bundle throughout | ac21178f2bafd6f28d5b1bc2068270c84a11d444024a56f03fa2d4938924072d |
| SQLite worker throughout | 290681933772e61cd4263299a886be9186ac9073f790c839f06dacb906a99ce7 |
| A snapshot | 0d0d6bb2457735b15a7def291fcd4646a44257ee3a6b1f82af9549ec5c3c3b1f |
| A active revision | a486dab941b29b737fd53ac8b0c73e845b0d7e444afc6df312fd9eb96d6cb52f |
| A after confirmed exclusions | 834de86277501a19fdae1f19d3c8e4e455a3227cd179bb1714c5af4a99182eee |
| B snapshot | 62947b98dbc10369c33f2ed5595828b738da1374e31849550bfb0839dece74c8 |
| B active revision and compatible rollback | f142de33ecdc9af8e2b33e017e5ca6e6adda96dcdb281b1774a03cf36ab6da73 |
| Temporary rename revision | 7f4670106ddc6e580a867cf3621eebf876883c7eafe857434e34100f0a36591a |
| Session plus original market evidence | a2d5b94a92d81f574aa94d906455803caa040515596e7c7c750a2169ebf3039f |

## Packaged Windows check

A separate Playwright check used the unmodified unpacked Windows application and an isolated local profile. It exercised the pinned release with two inventories. It did not substitute the synthetic league source.

1. Launch with the export request and inspect the Workbench recipe data. The Magic upgrade step offered Regal Orb.
2. Close the app. Add Dawn Dust and Dawn Rite to the exported knowledge, update the step, set cold resistance weights to zero and approve the replacement with the Regal Orb and Iron Greaves exclusions.
3. Restart and inspect the same step. It listed only Dawn Dust. The side-specific Regal step gave an unavailable reason and the unavailable list contained Regal Orb.
4. Request rollback to the original snapshot and restart again. The store quarantined the incompatible rollback. The recipe and exclusion results stayed identical. Both desktop file hashes matched the first launch.

| Artifact | SHA-256 |
|---|---|
| PoE2 Savant.exe | a7be3a5dbd51bce8327a6f249525b0236ae8a72fd1a0b99104adae982edfca3a |
| resources/app.asar | d581cb8e64a18896f422865dfd1cb9cd8e021e2c092a1d3fde5135d8fd173ca1 |
| Original inventory | 5d7b90364a4e8f92ad31132208a223e3056fecd6b80e62be1ca48b6a813c516e |
| Replacement inventory | ed77ad792497c374f062c053c4e09ee59c5594e3ee425af8991c23a89c5b0453 |

## Other checks

Type checking, lint, formatting and git diff checks passed. The tracked-file scan for common credential and private key patterns returned no matches. All 273 unit, 47 smoke and 5 Electron tests passed. The final rollback extension also passed independently. The Electron suite used one worker with 90-second tests and 18-second assertions. Portable Windows packaging with store compression and the unpacked developer build both succeeded. The Playwright runner reported a color environment warning. Signing is disabled in this project.

No live trading, game input, real-player profitability check, clean-machine installation or release was performed. These fixtures establish the tested mechanics and evidence boundaries only. Specialized recipe families still require handlers as described in [phase 5](active-knowledge.md#Strategies-and-recipes). The build profiles are synthetic. See [the milestone](framework-v1.md) for the remaining backlog.
