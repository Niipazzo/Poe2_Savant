# Application v1 transition

Use Open Savant on the compact overlay or tray. The --studio flag also opens the workspace. Escape returns to Inspect and then closes the workspace. Open Tools from the navigation rail for specialist tasks. Close Savant from the tray.

## Behaviour inventory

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
