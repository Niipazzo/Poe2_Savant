# Application v1 transition

## Current desktop

After #131 the project owner chose immediate retirement of the original application. Studio is the only window. Launch normally, close to the tray, reopen with Open Savant or quit from the tray. Inspect accepts manual paste. Limits and Knowledge remain available. Existing local records stay in place.

The compact overlay, game shortcuts, advanced settings, currency editing, price entry, capture review, recipe browsing, simulations and advanced session controls are unavailable. Rebuild needed capabilities through the public contracts. Keep user-owned documents, storage keys, framework modules and adapters independent of the UI.

Run npm run test:e2e for workspace isolation and upgrade checks. The archived replay driver and specialist-window tests depended on the removed bridge. Use [285470c](https://github.com/Niipazzo/Poe2_Savant/tree/285470c) for historical reproduction only. The matrices below describe the pre-retirement application. New replay coverage must use independent fixture setup and the Studio bridge.

## Historical behaviour inventory at #131

| Existing entry | Destination and owner | Regression check |
|---|---|---|
| Ready overlay, hide, expand, shortcut, tray, positioning | Desktop host and compact overlay. Keep the nonfocusable window and its rich modifier details. | desktop.spec, desktop tests |
| Copied equipment | Inspect in the workspace. Workbench keeps an inline rescan during session editing. | studio.spec, discovery.spec and packaged replay |
| Estimate, alternatives, risk, stop and recovery | Public inspection card in Inspect. Preserve full advanced data in Workbench for editing. | framework tests and both matrices |
| Profile activation and accounting | Limits for explicit currency choices. Market retains reset, conversion previews and sparse overrides. | public.test, discovery.spec and preferences smoke |
| Package provenance and compatibility | Knowledge for local inspection. Keep approval, exclusions and rollback in the knowledge adapter. | knowledge smoke, release tests and replay |
| Currency refresh, captures, OCR, settings, reports | Specialist windows remain owned by Desktop. Keep consent and provider restrictions. | discovery.spec and desktop.spec |
| Session edits, goals, evidence, pins and corrections | Workbench. Inspect starts and stops sessions. Preserve records and pricing history. | upgrade.spec and replay |
| Development knowledge tools | Development build only. Keep the production bridge isolated. | development build and package boundaries |

The specialist windows still consume internal views. Their replacement needs equivalent capture, risk editing and correction coverage before removing those paths. See the [product backlog](application-v1.md#backlog) for ownership. Keep framework-v4 available for rollback. Back up the entire closed local profile before changing versions. If an incompatible database is detected, keep the original untouched and restore a compatible copy with its matching client.

## Replay protocol

Use the [v4 procedure](framework-v4-transition.md) from an isolated Windows build. Run tools/transition.cjs normally and with CEILING=enabled. Each comparison submits through the packaged Inspect screen and checks the rendered verdict and reason against the public reply. Compare the entire card to the headless projection and the workbench result to the independent expectations. Pass the ordinary and extended matrix.json paths to node tools/application-parity.cjs. It checks within-run identities and all v4 result fields except profile-specific scope digests. Build, version, patch and league must still match.

Expected edge cases include an explicit choice without a reference, preserved retired amounts, unsupported operation diagnostics without payloads, profitable crafting without recipes, latest scan wins and rejection of incompatible preference versions without modification.

## Verification

[Recorded synthetic outcomes and hashes](evidence/application-v1.json) cover 15 ordinary and 15 extended cases. Both runs matched the archived v4 decisions and semantic projections. Missing outcomes and incomplete recovery produced Manual Review. Two provider representations produced the same profitable Craft without a recipe. A 50% loss chance vetoed crafting.

Set NO_EX=1 for the separate clean-profile run. The client required a reference, saved limits in Moon Coin, restarted, displayed 40 Moon Coin as 4 Solar Flake and selected Craft with a 10 Moon Coin upfront cost. The headless client must install the selected release before importing the public package. Loading the package first reproduced an incorrect Sell on partial evidence during development.

## Retirement and upgrade

The two equipment entry forms share EquipmentInput. The old bench paste command was removed. Inline inspection uses the same validated versioned request as the workspace and only the recognised editor main frame may submit it. The separate journal, market controls, report copying, specialist overlay details and editor operations are still in service. No stored records or supported workflows were intentionally removed.

For the upgrade test, compile the pinned ba379fd tree separately and point SAVANT_V4_DIST at its dist folder. The test starts that build with an isolated profile, copies the closed profile, swaps the installation to the new dist, launches, relocates and launches again. The saved preferences and active knowledge database matched byte for byte. The private observation, pending session and correction survived. The preferences smoke test rejects schema 99 without altering the file and reopens a separate compatible backup.

The Windows checks use synthetic data. Live game hotkeys, real monitor disconnects and provider permissions still require player verification. No distribution or master promotion is part of this milestone.

## Check results

- Type checking, package boundaries, lint, formatting and 316 unit tests passed.
- All seven desktop tests passed on the replacement build. The new workspace test exercises a 150% display scale, navigation, isolation, bad commands, rapid scans, unsupported input and reopening. The packaged matrix uses normal scaling.
- All 53 smoke tests passed across runs. Startup timed out under concurrent Windows workloads and took 29.28 seconds of its 30-second allowance in isolation. Keep startup latency under review. The desktop preview test now waits up to 45 seconds for window creation.
- Both replay matrices and the clean catalogue scenario passed again after removing the separate paste command. Evidence records the final unpacked production build.
