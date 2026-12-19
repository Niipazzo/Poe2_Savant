# Framework v5 verification

Implementation started from dev at 948617e with Application v2 through #144. Use [the public API](runtime.md#framework-v5-capabilities) and [the replacement criteria](quality.md#framework-v5).

## Reproduce

From a clean LF archive under the project temporary directory, use Node 24 and npm ci. Run npm run typecheck, npm run lint, npm run format:check and npm test. Run npm run verify:client -- ABSOLUTE_TEMP_DIRECTORY to compile a standalone consumer and exercise public exports. Build with npm run build -- --config.compression=store and run node tools/verify-studio.cjs. Use the [Windows smoke and upgrade procedure](application-v2-transition.md#reproduction) with copied profiles. Keep captures and working directories outside the repository.

## Results

- #145–147. Independent public calls ran without Electron. Two providers returned the same conversion with distinct provenance. Ten units became sixty over two hops and fifty-four with a supplied ten percent cost. Tests covered inverse conversion, missing evidence, throttling, invalid scope, cancellation and repeated close.
- #148–150. Bundled and external records passed through schema and semantic validation. The historical seed retained its original digest. Bundled recipes, actions and starter strategy moved to structured data. The replacement fixture selected primary and recovery containers through place version 2. Unknown version 999 blocked activation. The standalone projection charged six for two inputs and returned 0.25 and 0.75 branch probabilities. The occupied container blocked another placement.
- #151–152. The same forty-unit sale produced thirty-six under the explicit ten percent net assumption and forty under gross. Original receipts survived. Tests separated asks, rejected conflicts, exercised a custom policy and changed stage, budget, substitutes, viability and popularity independently.
- #153–155. Market-only and inspection-only releases rejected unavailable operations. Reviewed build changes activated within the running client, stale tokens failed and a rejected rollback preserved quotes. Parallel clients had distinct tokens and closing one during inspection left the other usable.
- #156. Both clients passed both fifteen-case matrices with semantic digest 04d97591df0aa79868a103f51c47ea2f4f4d777cad64bc1dc2d4def22eed6109. The extra fixture used Solar Flake and Moon Coin, a new class and build, and no bundled currency IDs. Retiring the reference forced Manual Review. Packaged Studio and the SDK used synthetic evidence. All 317 unit tests, 53 Windows smoke tests, Studio activation and both profile upgrades passed. Static and dependency checks passed. The final JSON import attribute fix produced identical compiled file hashes.

| Unchanged Windows artifact | SHA-256 |
| --- | --- |
| Unpacked executable | b67066a9d5004e766d5b6931aca7d2e8520f67acec49b6d3a134a44e72989556 |
| app.asar | 3f7a0ac05bc1bb55ca517df048407a2ef881d592711b56dbbbb783190e0a8a04 |
| Storage worker | 28f35a0a36eefaaa260e3d223a8def2e8598aab9ffb450d391bae1430d758b0e |
| Portable executable | ee4dc8eff8e4dd09f433cc2197ef5f8c492823966a87bc8bdc3479b9fd730ab5 |

## Limits

These tests exercise synthetic game data. Live exchange reliability, prices, gameplay focus and capture quality remain player checks. No forced process kill during a knowledge transaction was performed. Game manifest replacement occurs on runtime startup. Within-release activation uses the running client. Historical unit aliases, bundled import logic and specialised mechanics still exist. Trusted code must supply genuinely new operations. The player-facing installation does not load arbitrary code from a package.
