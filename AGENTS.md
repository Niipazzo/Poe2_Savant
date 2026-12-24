# PoE2 Savant

Windows companion for Path of Exile 2 players. An Electron, React and TypeScript overlay evaluates equipment and guides manual crafting.

## Read before you…

Open only the row you need. Cards link deeper.

| When you… | Read |
|---|---|
| implement or change code | `docs/agent/implement.md` |
| write or run tests | `docs/agent/test.md` |
| check that a change works | `docs/agent/verify.md` |
| make a structural or design choice | `docs/agent/architecture.md` |
| review a change | `docs/agent/review.md` |
| need product context | `docs/product/brief.md` |
| check requirements by ID or milestone | `docs/product/requirements.md` |
| change the overlay | `docs/ux.md` |
| anything else | `docs/README.md` |

## Non-negotiables

- Use the compiled, unpacked Windows app for development, manual testing and sample collection. Run `npm run build:dev` in a clean source snapshot under `D:\08-temp\PoE2-Savant` with real output directories because Electron Builder can skip junctions. Keep the entire `win-unpacked` folder together and launch `D:\08-temp\PoE2-Savant\Latest\win-unpacked\PoE2 Savant.exe`. Reserve the single-file portable EXE for distribution. Preserve active build junction targets during cleanup. The user authorizes stopping the running Savant Dev executable without asking when replacing that build. Match its full path and restart it after the update if it was running.

- Read docs/adr/0006-framework-v1.md and docs/adr/0007-framework-v2.md before implementation, design or review. Follow docs/framework-v2.md for delivery order. Target framework-v2 for v2 phase PRs.

- Choices the docs leave open: decide, build, and record a gap line; pending gap files bind you (docs/conventions.md#Gaps).
- Follow the confidence threshold and flag self-approved decisions (docs/conventions.md#Project rules).
- Keep game actions manual and respect data provider restrictions (docs/product/brief.md#Non-goals).
- Use Manual Review when evidence cannot support advice (docs/ux.md#Verdicts).
- Verify changes against docs/quality.md#Checks.
