# Framework v1

[Milestone](https://github.com/Niipazzo/Poe2_Savant/milestone/2) · [Binding decision](adr/0006-framework-v1.md) · [Exit checks](quality.md#framework-v1) · [Local knowledge review](active-knowledge.md)

[Framework v2](framework-v2.md) now takes priority over feature expansion. The v1 phase PRs still target `framework-v1`. Their combined baseline is recorded in the [v1 transition evidence](league-transition.md). Check GitHub for current review and merge status.

| Phase | Required outcome | Existing work to reconcile |
|---|---|---|
| [1 · #76](https://github.com/Niipazzo/Poe2_Savant/issues/76) | Enforce one verified game context | #6, #33, #37, #58, #62 |
| [2 · #77](https://github.com/Niipazzo/Poe2_Savant/issues/77) | Convert between arbitrary currencies using market evidence | #24, #30, #31, #32, #48, #62 |
| [3 · #78](https://github.com/Niipazzo/Poe2_Savant/issues/78) | Activate validated game knowledge and propagate confirmed removals | #4, #33, #35, #36, #37 |
| [4 · #79](https://github.com/Niipazzo/Poe2_Savant/issues/79) | Drive crafting and simulation from shared action definitions | #38, #39, #40, #41, #43, #58, #72 |
| [5 · #80](https://github.com/Niipazzo/Poe2_Savant/issues/80) | Evaluate recipes and strategies without named exceptions | #42, #43, #44, #45, #58, #61 |
| [6 · #81](https://github.com/Niipazzo/Poe2_Savant/issues/81) | Use league-aware build knowledge for equipment and crafting targets | #20, #29, #45, #65, #66 |
| [7 · #82](https://github.com/Niipazzo/Poe2_Savant/issues/82) | Prove a league transition on one unchanged executable | #45, #46, #62, #66 |

## Historical backlog order

The [v2 backlog](framework-v2.md#backlog) supersedes this sequence.

Keep #62 and draft PR #75 intact. Check context selection, historical rates and conversions against phases 1–2 before integrating. Merged work on open issues remains evidence to verify. Do not duplicate it or close tickets solely because code exists.

- #24 and #48 consume phase 2. #36 consumes phase 3. #72 depends on phase 4. #61 uses phase 5.
- #20, #29 and #65 consume phase 6. Keep personal targets, observed adoption and resale evidence distinct.
- The original plan was to resume M2 after phase 7 with #63 including the sale-record foundation from #46, then #64, #66 and #45. Full history stays in #46. Keep #67 opt-in and separate.
- A dependency identifies the earliest usable contract. Framework completion takes priority over feature expansion. Independent fixes and player verification can continue.

## Review each phase

Identify the owner of every rule, its consumers and its failure mode. Supply a fixture that changes content without editing a consumer. Record remaining hardcoded exceptions and their removal ticket. Keep existing manual play, privacy, licensing and financial safeguards.
