# Framework v2 transition on Windows

Run the check in an isolated Windows checkout under D:\08-temp\PoE2-Savant. Set TEMP and TMP to a directory there. Install the lockfile with npm ci, run npm run build -- --config.compression=store and then node tools/transition.cjs. The harness writes a new temporary profile and prints its path. Keep the profile outside Git.

The packaged app runs with --offline-replay and a simulated Steam library. Release approval, evidence storage, session commands and knowledge activation use the production paths. The executable never contacts a live provider during the fixture. The test compiles a Node client and a helper once before recording identities. The helper uses Electron's approved release and Workbench IPC state to run the renderer's ranking and simulation functions outside the UI. The Node client opens the same profile independently. Both load the same reviewed evidence. This compares returned data and decisions, not rendered pixels.

## Decision matrix

The [recorded matrix](evidence/framework-v2.json) includes SHA-256 identities, manifest IDs, knowledge snapshots and revisions, independent expectations and the shared observed projection. The runner requires equality before writing each result.

| Synthetic input | Required result |
|---|---|
| Magic boots, build 27491294, Replay 1 | Life recipe first. No build match. |
| Replay 2 on the same build | Retain spending of 7 and both personal choices. Reject a stale command. |
| Build 27491295, Replay 3, Frost Mantle | Two matches. Life weight 5. First strategy and new mantle recipe. Two Dawn Dust cost 4 Moon Coin. Forced life reaches Rare with unknown tier odds. |
| Equivalent trade records replacing currency pairs | Same conversions, options, ranking, simulated branches, explanation and price. |
| Raise the first strategy’s priority number | Select the second strategy with unchanged costs and eligible recipe. |
| Restore a compatible snapshot | Restore the first strategy and the same costs. |
| Set a life tier weight to zero, retire Dawn Rite and invalidate an interaction | One match. Life weight 1. Second strategy. Dawn Rite disappears from options and simulation. |
| Roll back across releases or activate a bad checksum | Quarantine both attempts. Keep the retired action excluded and retain the prior observation and spending. |

Every row lacks a sell-now estimate. Both clients returned Manual Review with low confidence. The league-only change identified the blocked route pin. The other cases explained which estimate to add. The separate framework test covers a supported sale without a strategy, two profitable alternatives, incomplete values and an unusable newer conversion.

## Checks on Windows x64

At e5aec22, TypeScript, ESLint and Prettier passed. The run covered 296 unit tests, 51 smoke tests and six Playwright desktop tests with a single desktop worker. Both unsigned builds completed, including the portable package with store compression and the development build. The replay used the unpacked executable from the portable build.

## Limits

These releases share a patch. The data is synthetic and provides no evidence of real league balance. The test uses an unpacked unsigned application. Clean-machine installation, live market access, hotkeys in game and player advice validation remain separate checks.
