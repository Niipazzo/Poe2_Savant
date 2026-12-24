# Savant session handoff

For OCR work, replay the de-identified listings in `D:\06-My documento's\GDrive\Dev\Poe2Savant\OCR\cases` via `SAVANT_OCR_CASES` and `test/ocrReplay.test.ts`. Check the local originals under `D:\08-temp\PoE2-Savant\Private-samples` before requesting more examples. Keep screenshots and seller details out of Git and cloud storage.

Use the compiled, unpacked Windows app for development, manual testing and sample collection. Run `npm run build:dev` in a clean source snapshot under `D:\08-temp\PoE2-Savant` with real output directories because Electron Builder can skip junctions. Keep the entire `win-unpacked` folder together and launch `D:\08-temp\PoE2-Savant\Latest\win-unpacked\PoE2 Savant.exe`. Reserve the single-file portable EXE for distribution. Preserve active build junction targets during cleanup. The user authorizes stopping the running Savant Dev executable without asking when replacing that build. Match its full path and restart it after the update if it was running.

Work on dev from the [product priorities](backlog.md#product-priorities). Preserve the [#172–177 checks](decision-verification.md#crafting-and-evidence). Preserve the [valuation and retirement regressions](decision-verification.md#valuation-and-retirement) for #170 and #171. Focus on amulet crafting. Boots evidence under #4 and #33 is deferred. Preserve the [scope and variant regressions](quality.md#product-regression-cases) for #178 and #179. Follow [ADR 0013](adr/0013-decision-ownership.md), [ADR 0014](adr/0014-evidence-and-impact.md) and [adverse evidence checks](quality.md#audit-regression-cases). Preserve the [#157–169 baseline](decision-verification.md), separate live player checks and the detached #62 research checkout.

Application work through #131 is preserved at the application-v1 tag. See [transition evidence](application-v1-transition.md) before changing the workspace. The legacy desktop was removed after #131 by explicit request. Build missing workflows directly on the public workspace API. Preserve the separate #62 worktree and framework-v4 reference.

Start by checking the current branch, worktrees, open PRs and their linked issues. An open issue can already have merged code. Use Git history and tests to verify shipped behavior. This is a dated handoff, not a live status board.

## Where decisions live

- [Product brief](product/brief.md), [requirements](product/requirements.md), [UX](ux.md) and [architecture decisions](adr/README.md) describe the baseline.
- [Pending decisions](gaps/) carry forward ticket-specific decisions until reconciled with product docs. See [conventions](conventions.md).
- [GitHub issues](https://github.com/Niipazzo/Poe2_Savant/issues) hold acceptance criteria and planned work. When an agreement changes behavior, record it in the appropriate ticket or project doc and explicitly distinguish proposals from implemented behavior. Update this handoff when priorities or durable preferences change.

## Current priority · 2026-12-19

Start [#122](https://github.com/Niipazzo/Poe2_Savant/issues/122) on application-v1 from ba379fd, including #112–#121. Read the [roadmap and backlog](application-v1.md), [ADR 0010](adr/0010-application-v1.md), [v4 evidence](framework-v4-transition.md) and [exit checks](quality.md#application-v1). Keep the reference client runnable through #130. PRs #70 and #75 merged to master. Keep separate local #62 edits intact. Application and framework work stay off master until explicitly promoted.

## Historical checkpoint · 2026-12-18

Market Capture merged in #68. Check [PR #70](https://github.com/Niipazzo/Poe2_Savant/pull/70) for [#58](https://github.com/Niipazzo/Poe2_Savant/issues/58), branch codex/58-next-craft. At this checkpoint it awaits player verification. Do not merge without approval. See [#58 decisions](gaps/58.md).

- Alt+2 shows the next supported step, costs, risks, stop conditions and optional alternatives. Keep the financial verdict separate and label uncertain profit. Protect uncertain rolls by default. Overrides apply to the current view and scan. Preview requires patch and league confirmation for actionable advice.
- During an active craft, compatible scans should keep a visible Workbench open. Verify in game. Scans are evidence, never automatic confirmation of an action. Session accepts several currency tags with editable quantities for one before/after pair. Scan once with the hidden desecrated affix and again after revealing. Confirm free or Omen of Abyssal Echoes separately from the bone step. Test Sinistral Necromancy plus Preserved Rib, price summation, unknown costs and unrelated scans.
- Follow-up proposed during testing: show the cached total read-only by default with an optional override, freeze confirmed spending, leave missing prices unknown. Investigate the original Greater Transmutation with a null recorded cost. The exact cause is unconfirmed. Never rewrite historical costs using today's prices.
- The current ES helmet preference lives in src/craftTargets.ts. Life essences remain hybrid alternatives. Editable target profiles and profit-based automatic selection are future work.

## Product direction

- Keep legal mechanics, recipes, player targets, market evidence and risk preferences separate. [#29](https://github.com/Niipazzo/Poe2_Savant/issues/29) covers personal targets. [#41](https://github.com/Niipazzo/Poe2_Savant/issues/41) models branches. [#44](https://github.com/Niipazzo/Poe2_Savant/issues/44) compares incremental profit against selling now. Auto should rank pure ES, hybrid Life/ES and build-specific targets within limits. Allow a pinned path for this craft, warn on changes and never silently switch it. [#45](https://github.com/Niipazzo/Poe2_Savant/issues/45) covers comparison. [#46](https://github.com/Niipazzo/Poe2_Savant/issues/46) covers history and realised sales.
- Keep gameplay manual and offline-capable without runtime AI. Refresh prices only on request. Use shared price formatting and the chosen small unit below one Divine. Reviewed OCR asks are not completed sales. See #62–67 for comparables, valuation, build drift and opt-in sharing, #69 for offline Claude review, #48 for supplemental prices and shared caching.
- Preserve the backlog for customizable hotkeys (#18), Quick Scan (#27), Weighted Sum v2 (#20), currency ratios (#24) and expanded recipes (#61). Verify provider restrictions before expanding capture behavior.

## Working preferences

Self-approve routine choices only above 95% confidence and flag them. Keep the UI compact, hide details until requested, and reserve scrollbar space. Skip attaching plans. Provide only the unpacked development build and a short player test checklist with draft PRs. At release, ship both a ZIP of the unpacked build and the portable single EXE. Keep temporary builds and private captures outside Git. Keep private research, transcripts and identifiers out of commits. Local folder conventions are in the main checkout's AGENTS.md.

Prefer compact, responsive workbench layouts. Put related information side by side, align repeated fields in columns, and keep evidence collapsed. Session shows modifier changes and indicative replacement costs. Preserve unknown historical spend. Edit steps on the displayed closed session before starting another. Keep original evidence and use effectiveSteps for corrected history. #46 still needs browsing older archived sessions.
