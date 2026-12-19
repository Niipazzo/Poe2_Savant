# Shared decisions and league replacement

Work on dev for [#157–169](backlog.md) follows [ADR 0013](adr/0013-decision-ownership.md). All inputs below were synthetic. No player accounts, live providers or gameplay were used.

## Valuation and retirement

At 59d7137 a 10% fee created a false disagreement and the retirement preview missed two builds. Commits 6d0047c and d0bb89f address #170 and #171.

- test/auditDecisions.test.ts compares the public and local decisions for a sale and estimate of 40. Deducting 4 once yields 36. A gross estimate of 36 still conflicts with a sale of 40. Corrections, listings and exchange evidence exercise the boundaries.
- The same suite compares release review with resolved builds. Removing all nine IncreasedLife facts disables Echo runner and Plain runner. Partial loss or an IncreasedMana alternative retains eligibility. Unconfirmed omission stays unresolved.
- test/activeKnowledge.test.ts checks the named preview, approval and rollback with both retained and physically removed records. Confirmed withdrawals survive rollback. Retired group names permit validation of historical references only.
- The independent client and Windows replay use matching evidence in the currency replacement case. Broader adverse evidence comparisons remain under #174.

## Observations

| Issues | Evidence |
| --- | --- |
| #157–158 | Withdrawal removed the affected currency, action and recipe inputs. Rollback and restart preserved the exclusion. A child process was killed either side of SQLite commit. Before recovery the database held zero or one review respectively. With approved input retained, both reopened twice with one review and the new revision. Pending session and receipt checks ran separately in the replacement and upgrade suites. |
| #159 | Ledger capture and display defaulted to the declared unit. A missing conversion returned unknown. Historical scans still displayed 6.00 Ex. |
| #160 | Stargazer required maps and ten Moon Coins. Nine excluded it. At ten, Ward substituted for Spark and the nerf scaled five to three. Ignored builds stayed out of ranking. |
| #161 | The public host bridge rejected a stale token. Older snapshots from a selected source were refused. Refresh, cancellation, cooldown, profile isolation and teardown ran offline. |
| #162 | Gross sale 40 became 36 after a ten percent fee. A 75% chance of 200 and 25% chance of 25 gave gross expected proceeds of 156.25. With expected spending of 12.5, incremental profit fell from 103.75 to 92.125. The original observation remained 40. |
| #163–165 | A protected group stayed in place in preview and standalone removal. Two charges at three cost six. Protected rerolls preserved the original value. A ceiling excluded the higher tier. Uncertain floors and random removal produced unknown mass. Recovery through a dependent container used observed state. |
| #166 | Knowledge review compared stored, checksummed facts and displayed additions, changes, missing evidence and affected dependants. The public release comparison distinguished a confirmed currency withdrawal from an omitted action and rejected changed package bytes. |
| #167 | Boundary fixtures caught a consumer import, local scoring arithmetic and a numeric price fallback. A formatter and provider alias passed. These checks cover known patterns and still require review for indirect duplication. |
| #168–169 | Both 15-case controls passed through the external client and packaged Studio. A changed cost failed comparison while the verdict stayed Craft. A separate economy replaced the container, dropped a currency, build and action with a pending session, and rejected stale and current confirmation attempts after reopening. Missing evidence yielded Manual Review. Unsupported operation version 999 blocked activation. |

## Reproduce

Use Node 24 and a clean LF archive under the project temporary directory. Run npm ci, npm run typecheck, npm run lint, npm run format:check and npm test. Build with npm run build -- --config.compression=store. Run npm run verify:client -- ABSOLUTE_TEMP_DIRECTORY and node tools/verify-studio.cjs. Run npx vitest run -t "@smoke" --maxWorkers 1 after the packaged replay exits. Use the [desktop and copied upgrade procedure](application-v2-transition.md#reproduction).

Static checks, 320 unit tests, 56 smoke tests, packaged Studio and two copied baseline upgrades passed. All seven compiled outputs matched after the final SDK-only additions. The production dependency audit reported zero findings. The full npm installation reported 12 moderate and one high finding including development dependencies. No dependency versions changed.

Both controls returned semantic digest 04d97591df0aa79868a103f51c47ea2f4f4d777cad64bc1dc2d4def22eed6109. The packaged harness checked the following SHA-256 values before and after each run.

| Artifact | SHA-256 |
| --- | --- |
| Windows executable | 2ec62aece19e1a66c57851dfdf60f2ec685e915ed166f87e898f9e8503618b71 |
| app.asar | 23615204a7f53cb9025abbc1f2e71edac3dbf0e4816cc3a5b85e7ad262ceeb91 |
| Storage worker | 6ea522f9052d6b2e068a28b694ece41b96862af2c217d538d223176c3cdebc99 |
| Portable executable | e2b122a2dc23e70ead4fe17f127d18117424a55381d22d777b75924c587d07fe |

## Limits

The [public contracts](runtime.md) support a subset of detailed item transitions. Roll examples are bounds. Missing spawn or loss weights cannot establish odds. Full release changes require restarting the runtime. Approval remains independent of the comparison preview. Live capture quality, market calibration, player focus and real crafting outcomes remain [product checks](backlog.md#existing-product-work).
