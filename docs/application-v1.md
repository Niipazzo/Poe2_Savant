# Application v1

[Milestone 6](https://github.com/Niipazzo/Poe2_Savant/milestone/6) · [ADR 0010](adr/0010-application-v1.md) · [Exit checks](quality.md#application-v1)

The application-v1 branch starts at [ba379fd](https://github.com/Niipazzo/Poe2_Savant/commit/ba379fd8dde8eda201c77d061616a429efdfee02), including all ten [Framework v4](framework-v4.md) phases. The Windows workspace now runs on those engines. See [migration inventory and verification](application-v1-transition.md) for the current workspace and the retired features.

## Delivery order

The phases below were developed directly on application-v1. Keep framework-v4 as the reference. The desktop entry point is apps/desktop, with host integration in src/main.ts. Launch Savant directly or reopen it from the tray. The overlay and specialist windows were removed after #131.

| Phase | Supports | Required outcome |
|---|---|---|
| [#122 · Separate the desktop, framework and adapter packages](https://github.com/Niipazzo/Poe2_Savant/issues/122) | R71, R72, R77, R88 | Define workspace ownership and dependency direction for the new desktop, framework and adapters. Keep the v4 client runnable for comparison. |
| [#123 · Define a stable public framework API for applications](https://github.com/Niipazzo/Poe2_Savant/issues/123) | R4, R56, R62, R72 | Expose typed, versioned requests, results and errors for inspection, pricing, planning, knowledge, preferences and session commands. Define evaluation identity and cancellation. |
| [#124 · Bootstrap the new Electron client and validate IPC](https://github.com/Niipazzo/Poe2_Savant/issues/124) | R71, R72, R77, R79 | Compose adapters at startup. Expose a narrow typed preload bridge with validated payloads, sender checks, scoped replies and explicit lifecycle ownership. |
| [#125 · Build the shared visual system and accessible verdict components](https://github.com/Niipazzo/Poe2_Savant/issues/125) | R56, R93, R94 | Review the existing style and player tasks before settling the first screen. Define reusable colour, typography, spacing, focus and density rules with representative components. |
| [#126 · Build shell navigation, tray and overlay window behaviour](https://github.com/Niipazzo/Poe2_Savant/issues/126) | R1, R2, R5, R7, R93, R94 | Separate the compact overlay from the main workspace and settings. Route player-initiated activation, dismissal, tray restore and exit through the host. |
| [#127 · Persist profiles and currency-aware preferences](https://github.com/Niipazzo/Poe2_Savant/issues/127) | R57, R58, R71, R77, R78 | Use the framework for validation. Persist display choice, accounting identity and units for monetary overrides. Preserve existing explicit choices and historical amounts. |
| [#128 · Expose active knowledge status and update diagnostics](https://github.com/Niipazzo/Poe2_Savant/issues/128) | R13, R72, R76, R78, R79 | Show installed build, active patch, league, revision, provenance, compatibility and safe recovery options. Keep activation user initiated and diagnostics local. |
| [#129 · Deliver the first end-to-end equipment inspection](https://github.com/Niipazzo/Poe2_Savant/issues/129) | R1, R4, R7, R56, R62, R93, R94 | Support manual paste and permitted hotkey acquisition, preliminary inspection and one final framework verdict with evidence, costs, risks, alternatives and stop conditions. |
| [#130 · Verify the replacement client against the v4 reference](https://github.com/Niipazzo/Poe2_Savant/issues/130) | R56, R71, R72, R77, R78 | Compare packaged replacement and headless workflows to independent expectations and archived v4 results. Inventory legacy behaviours and track each replacement, deferral or intentional removal. |
| [#131 · Retire superseded desktop code and verify upgrade recovery](https://github.com/Niipazzo/Poe2_Savant/issues/131) | R5, R71, R77, R78, R79 | Use the phase 9 inventory to remove superseded screens, IPC, build paths and layout-only tests. Preserve reusable styles, domain fixtures, behavioural tests and durable data. |

## Parity and retirement

Use [v4 recorded evidence](framework-v4-transition.md) and independently calculated outcomes as the starting oracle. Reproduce both 15-case runs with the new packaged client and a headless client. Compare semantic results under matching scope. Record expected differences in presentation and profile-specific identifiers. Preserve artifact hashes within each run.

Add a clean catalogue without Ex, a retired preference, an unsupported operation, a profitable action without a recipe, stale replies after rapid rescans and recoverable migration failure. The earlier reference cannot supply all these expectations. Write them before testing and verify directly against the public contract.

Before #131, maintain a behaviour inventory with the old entry point, replacement or intentional deferral, evidence and owner. Unexplained regressions block deletion. Keep domain tests, reference fixtures, saved-data compatibility and user-owned records. Retire only superseded presentation tests. No milestone phase authorises a public release or promotion to master.

## Backlog

This ordering supersedes earlier delivery notes. Keep existing product milestones and acceptance criteria. Review merged work and tests before resuming an open ticket. Independent fixes, privacy work and player verification may continue.

| Product work | Integration |
|---|---|
| #1–#12 | Treat M1 behaviour as the migration inventory for #130. Preserve supported behaviour, record outstanding gaps and avoid rebuilding completed features twice. |
| #18, #24, #27 | Use #124–#129 for host, settings and inspection. The recorder, stack ratios and inventory review remain separate product features. |
| #20, #29, #65 | Use #123, #127 and #128 for goals, preferences and verified build scope. Keep adoption separate from valuation. |
| #30–#32, #48, #52 | Use #122–#124 adapter boundaries and #127 accounting policy. Preserve manual refresh and permissions. Review capture quality before #58. |
| #33, #35–#41, #72 | Continue v4 mechanical contracts. Use #128 for provenance and diagnostics. Keep #36 deferred and estimated weights distinct from confirmed odds. |
| #42–#44, #58, #61 | Use #123 and #129 for commands, plan results, stops and recovery. Full recipe editing and advanced guidance retain separate scope. |
| #62, merged PR #75 | Reconcile the separate local work before integration. Distinguish asking prices from realised sales. |
| #46 → #63 | Deliver sale records and review #62 before listing history. Verify history and corrections in #130–#131. |
| #69 → #64 → #66 → #45 | Review OCR quality and finish #63 before benchmarking against #62. Supply calibrated evidence before comparing paths. |
| #67 | Keep sharing optional and separate. Preserve local-only defaults. |

Self-approved sequencing choice — keep the ten application phases in their own milestone and add targeted links to existing work. This preserves product ownership and makes the replacement's progress measurable.
