# Framework v3 transition on Windows

[Phase #111](https://github.com/Niipazzo/Poe2_Savant/issues/111) · [Expected and observed results](evidence/framework-v3.json) · [Replay](../tools/transition.cjs)

## Reproduction

Use an isolated Windows checkout under D:\08-temp\PoE2-Savant. Set TEMP and TMP to a directory there, install the locked dependencies with npm ci and run npm run build -- --config.compression=store. Run node tools/transition.cjs after packaging finishes. Do not start a build or test command that rewrites dist during the replay. The runner prints the location of its private synthetic profile and writes matrix.json after all assertions pass.

The harness starts the unsigned unpacked executable with an isolated profile, offline observations and a simulated Steam library. It builds the Node client and fixture helper once before recording SHA-256 identities. The clients load reviewed releases and scoped evidence through production code. The comparison reads Workbench IPC and Node workflow results. It does not calculate rankings, replace release modules or inject monetary outcomes. Each recorded actual projection represents both clients after an equality check. The app bundle includes renderer assets. The matrix records workers and Node separately.

## Cases and expected behaviour

| Scenario | Expected behaviour |
|---|---|
| Baseline and league-only switch | Inspect boots, reject a stale command, record a charge of 7 and correction to 8. Keep the saved goal and explain the blocked route after a league switch. |
| New build and equivalent providers | Rank the mantle recipe first. Two Dawn Dust cost four Moon Coin. Forced life outcomes have unknown tier odds. |
| Priority edit and compatible rollback | Select the competing strategy then restore the original ordering. |
| Retirement, incompatible rollback and bad replacement | The action disappears and life preference drops from 5 to 1. Both rejected changes leave the safe result active. The original observation remains readable. |
| Independent patch 2.0 package | Replace the entire catalogue with eleven records, including Relics, Tempered rarity, one prefix slot, two suffix slots, fixed rolls and two alternatives. Preserve session events before explicitly closing the old session. |
| Partial and complete sale evidence | With only the current sale and one outcome, return Manual Review. Add the missing sale and recommend the cheaper action. Both provider formats must return the same route, risk, ranking and verdict. |
| Finished item | A Spark prefix fills the only eligible side. The observed 130 sale supports Sell. |

### Independent financial check

A Solar Flake converts directly to 10 Moon Coin. The reviewed tier weights are 3 and 1. Ordinary sales of 130 and 10 give expected end value 100. Against selling the input for 40, the one-flake path earns 50 in expectation and the two-flake path earns 40. Both lose against selling in the low branch, a 25% chance. The cheaper path returns 500% on its crafting cost.

## Windows verification

TypeScript, ESLint and Prettier passed. All 304 unit tests, 53 smoke tests and six desktop tests passed. After an earlier launch timeout, the smoke suite ran separately with two workers, a 90-second test timeout and a 20-second polling timeout. Both the unsigned portable build and unpacked development build completed. All 13 replay cases passed with identical before and after hashes for the seven recorded artifacts.

## Boundaries

These fixtures exercise supported equipment grammar and manually reviewed offline facts. They do not establish live patch accuracy, clean-machine installation, in-game behaviour or provider permissions. Exact fixed-roll sales are a narrow supported case. Unknown probabilities, unsupported state changes and missing observations must never justify profit. The legacy bundled release retains specialised compatibility rules. Independent packages opt into declared actions and do not inherit that inventory.
