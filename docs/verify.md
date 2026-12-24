# Verify

## Market picker

In the compiled app, open Market with Alt+3. Click From, select the Currency icon and choose Divine Orb. Choose Exalted Orb under To. With rates available, edit each amount in turn and check the opposite amount. Repeat without a local icon cache and confirm the same controls work with initials. A new Steam build must leave public exchange browsing available while keeping unverified crafting advice blocked.

## Run

On Windows 11 x64 use the Node version in `.nvmrc`. Run `npm ci`, then `npm start` to open the PoE2 Savant preview. The first run downloads Electron. Run `npm run build` for `release/PoE2-Savant.exe`. The portable app needs no developer tools.

## Desktop preview (issue #1)

1. Copy only the EXE to a clean Windows 11 x64 environment. Launch twice. Expect a single tray icon and a preview above the foreground window, with keyboard focus unchanged.
2. Use Show overlay, Hide overlay and Settings from the tray. Dismiss the overlay with its close button. The tray must remain accessible. Settings can take focus when requested.
3. Switch Medium to Large and Top right to Bottom left. Confirm immediate changes. Quit from the tray and verify the app exits. Replace the EXE with a compatible build and relaunch under the same account. Verify both settings persist.
4. Record foreground behaviour and idle CPU and RAM for the combined processes. Compare with the provisional targets in [Quality](quality.md#responsive-analysis).

## Local storage (issue #2)

1. Run `npm run test:smoke` to check all seven record types, indexed offline lookups, rollback and byte preservation for unsupported databases. Run `npm run test:e2e` to exercise a version change and relocation with a temporary profile.
2. On Windows, use an isolated account or a temporary LOCALAPPDATA directory. Save Large and Bottom left in the previous portable build and quit. Replace the EXE with the new build and check that both settings persist. Expect `savant.sqlite` and `knowledge.sqlite` under `%LOCALAPPDATA%\PoE2Savant`.
3. With the app closed, seed the temporary knowledge file using the smoke fixture and compiled worker. Record the file hash. Launch offline and quit, then repeat after replacing the EXE with a compatible build and moving it to another folder. Check the same profile, unchanged hash, settings and indexed results. Monitor outbound requests for the synthetic observation. Keep real player data out of test evidence.

## Hotkey inspection (issue #3)

1. Run `npx vitest run test/parser.test.ts test/inspection.test.ts` and the full unit, smoke and desktop suites. The attributed third-party samples cover one normal helmet, one magic maul and one rare ring. Record the count of independently verified items matching every expected field divided by supported items tested, with class and patch coverage. Three samples cannot establish the 99% target across equipment.
2. Launch the compiled win-unpacked build in an isolated profile. Alt+1 shows Savant and Alt+3 opens Market, including from a closed workspace. Check Settings for conflicts. Quit from the tray to release shortcuts.
3. Save important clipboard content. In an English PoE2 client hover equipment and press Alt+2 once. Check that the copy replaces the clipboard, focus stays in game, the workspace stays hidden and the price or review notice fades after two seconds. Check a fresh currency quote and an unavailable rate. Confirm the previous equipment stays selected after currency scans.
4. Repeat on the same item, hold the key, hover empty space and switch away during copy. Check stale results disappear on failed inspections. There should be no game input outside PoE2, background reads, automatic retries or network requests. Check [GGG policy](https://www.pathofexile.com/developer/docs#policy) before changing this behaviour. Verify a fresh ownerless copy succeeds only for parseable English equipment. Reject an unchanged clipboard or a different owner process without reading text. Record client version and distribution for any mismatch.

## Equipment catalogue (issue #4)

1. Run `npx vitest run test/catalogue.test.ts test/storage.smoke.test.ts`. Check the [catalogue scope](catalogue.md) and confirm conflicting rows remain unchanged.
2. Run `npm run test:e2e`. Inspect the ring screenshot. Expect two open prefixes, zero open suffixes, a single multi-line suffix and a warning about the reference range. Expand the modifier pool to see unknown eligibility.
3. Inspect recognised boots with a movement speed prefix. Other movement speed tiers must be excluded. Verify that insufficient level, occupied sides, missing definitions and disputed ranges do not produce unsupported candidates.

## Unknown modifiers (issue #5)

1. Run `npm run test:e2e`. The discovery test replaces only the Windows acquisition adapter in a temporary Electron build and exercises the parser, catalogue, storage worker and overlay.
2. Inspect an item with an unfamiliar line. Expect a local discovery notice, Manual Review with a reason, and known properties. Observed values appear under the matching line. A missing league or patch stays unavailable unless supplied by the item text.
3. Rescan the same item. Expect no count increase. Choose **Different item?** and cancel. Confirm only for a genuinely distinct matching item. Reopen and rescan to verify the count stays at two. A different roll should update the observed range without changing the reference catalogue.
4. An observation counts an item text snapshot. A change to rolled stats can create a different snapshot of the same physical item. Identical copies without a stable identifier remain merged unless explicitly separated. No automatic verification, probabilities or tier boundaries follow from these counts.

5. Scan the supplied rare Waystone and magic Trap. Expect four and three modifier lines respectively, excluding Map Device instructions and granted skill. Reopen with Alt+1 to review the last equipment result. In Market enter a local rate and edit each amount in turn. Confirm category search and the displayed ratio.

The following item checks apply as the corresponding features ship.

## What to check

- Inspect equipment using the hotkey. Check focus, dismissal, narrow layout, keyboard and pointer access, and console errors.
- Compare known examples and independently reviewed player items against the verdicts and price estimates.
- Simulate stale data and a rate-limited provider. Check warning text and request backoff.
- Reinspect after a manual craft. Verify session cost, remaining budget and stop recommendation.
- Run the [quality checks](quality.md#checks) and report any unavailable checks.

## Evidence

Record commands, final result lines, observed windows, inputs and expected versus actual verdicts.
