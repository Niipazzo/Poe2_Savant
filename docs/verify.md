# Verify

## Run

On Windows 11 x64 use the Node version in `.nvmrc`. Run `npm ci`, then `npm start` to open the PoE2 Savant preview. The first run downloads Electron. Run `npm run build` for `release/PoE2-Savant.exe`. The portable app needs no developer tools.

## Desktop preview (issue #1)

1. Copy only the EXE to a clean Windows 11 x64 environment. Launch twice. Expect a single tray icon and a preview above the foreground window, with keyboard focus unchanged.
2. Use Show overlay, Hide overlay and Settings from the tray. Dismiss the overlay with its close button. The tray must remain accessible. Settings can take focus when requested.
3. Switch Medium to Large and Top right to Bottom left. Confirm immediate changes. Quit from the tray and verify the app exits. Replace the EXE with a compatible build and relaunch under the same account. Verify both settings persist.
4. Record foreground behaviour and idle CPU and RAM for the combined processes. Compare with the provisional targets in [Quality](quality.md#responsive-analysis).

The following item checks apply as the corresponding features ship.

## What to check

- Inspect equipment using the hotkey. Check focus, dismissal, narrow layout, keyboard and pointer access, and console errors.
- Compare known examples and independently reviewed player items against the verdicts and price estimates.
- Simulate stale data and a rate-limited provider. Check warning text and request backoff.
- Reinspect after a manual craft. Verify session cost, remaining budget and stop recommendation.
- Run the [quality checks](quality.md#checks) and report any unavailable checks.

## Evidence

Record commands, final result lines, observed windows, inputs and expected versus actual verdicts.
