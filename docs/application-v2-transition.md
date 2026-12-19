# Application v2 verification

The dev integration at 64083d5 combines master and application-v2. It retains the comparable asking-price work and keeps the previous Electron client retired. The [runtime](runtime.md) and Studio share the same adapter. The external Node gate ran before the new screens.

## Reproduction

Use an isolated Windows checkout under the project temporary directory. Set TEMP and TMP to a temporary directory outside the repository. Use Node 24, npm ci, then npm run typecheck, npm run lint, npm run format:check and npm test. Run npm run verify:client -- ABSOLUTE_TEMP_DIRECTORY to compile a standalone consumer and exercise the isolated Node package.

Build production with npm run build -- --config.compression=store. Run node tools/verify-studio.cjs from that checkout. This checks package entries and runs tools/matrix.mjs against the unpacked executable. It compares binary hashes across restarts. Replay data comes from test/replay-inputs.json and generated local fixtures. Expected decisions come from [the archived matrix](evidence/framework-v4.json) and independent cost checks. Only the obsolete sell-now screen prompt is normalized.

Run the smoke suite and test/studio.spec.ts with SAVANT_TEST_EXE set to the absolute unpacked executable path. Run test/upgrade.spec.ts twice, setting only SAVANT_V4_DIST to the compiled ba379fd dist on one run and only SAVANT_V1_DIST to the retired 05c0272 dist on the other. The upgrade harness launches copied installs through Electron. It preserves the original profile before switching dist and relocating the copy. Build the developer variant last with npm run build:dev.

## Observed results

- Static checks, boundaries and formatting passed on the LF archive. 317 unit tests and 53 Windows smoke tests passed. The Studio activation test passed on both unpacked builds at 150% scaling. Both upgrade runs preserved preferences, active knowledge, the corrected pending session, completed history and private synthetic observations.
- Both clients matched 15 ordinary and 15 extension cases each. Every run produced semantic SHA-256 `04d97591df0aa79868a103f51c47ea2f4f4d777cad64bc1dc2d4def22eed6109`. The packaged harness checked rendered verdicts, reasons, prices and selected plan costs. The profitable fixture returned 10 upfront, 12.5 expected cost and 67.5 profit. The alternate action returned 20 expected cost and 40 profit. A 50% loss risk vetoed crafting.
- A separate catalogue omitted Ex. Two solar converted to twenty moon and back. The packaged UI corrected a manual estimate and reopened a completed receipt with a matching sale. Retiring moon withheld advice. Effect version 999 blocked activation. The build fixture changed viability through reviewed data and approval on restart.
- The production archive contained Studio, its preload and workers, packaged dependencies, metadata and the tray asset. The developer builder and retired client were absent. A tracked-file search found no matching common token or private-key signatures.

| Unsigned local artifact | SHA-256 |
| --- | --- |
| Unpacked executable | E6FAC3B87608888974C9936BBD7AC24D31FE88D91B761EBBEE8A44E6A1D7BED9 |
| app.asar | 417A24E402A0295B30666007C4E06C8762088CD56FF21A45AD4C63BD276E58A3 |
| Storage worker | A5FFCD6EA05D6891667E6B82315CE208C4C3367A512584D94747276A4BD2C477 |
| Portable executable | 6F565B30C1DACB4F8964E36F6305C65100286312D6B8F6D0E04F99A4A45B3BC7 |

## Player checks

1. Verify the installed game and approved league in Knowledge. Check a current equipment sample and compare the advice independently.
2. Opt into Ctrl+C inspection. Verify passive focus, dismissal and placement across physical monitor changes. Confirm paste still works after disabling the listener.
3. Enable Alt+5 only for a local review. Check transcription, repeated asks and rejection. Stop capture and confirm it stays off on restart. Keep player identifiers and screenshots private.
4. Explicitly refresh the exchange and check live cooldown and recovery. No live provider or live game was exercised in the automated runs. Portable replacement on a clean player machine remains a release check.
