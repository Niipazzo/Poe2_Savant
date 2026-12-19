# Savant session handoff

Work on dev. [Framework v5](framework-v5.md) #145–156 extends 35218ae. Read [verification and limitations](framework-v5-transition.md) before resuming the product backlog. Follow [ADR 0012](adr/0012-framework-v5.md) and [phase checks](quality.md#framework-v5). Application v2 #132–144 is integrated after master and application-v2. See [verification and open checks](application-v2-transition.md), [public runtime](runtime.md) and [ADR 0011](adr/0011-application-v2.md). Keep live player verification separate.

Application v1 work through #131 lives on application-v1. See [transition evidence](application-v1-transition.md) before changing the workspace. The legacy desktop was removed after #131 by explicit request. Build missing workflows directly on the public workspace API. Preserve the separate #62 worktree and framework-v4 reference.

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
