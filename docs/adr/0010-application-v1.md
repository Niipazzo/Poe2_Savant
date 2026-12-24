# ADR 0010 — Replaceable Windows desktop client

## Status

Accepted 2026-12-19 for [Application v1](../application-v1.md). Extends [ADR 0009](0009-framework-v4.md) and retains the Electron, React and TypeScript stack and existing local persistence decisions. The rules bind new work. The roadmap tracks implementation.

## Context

The [v4 replay](../framework-v4-transition.md) demonstrates agreement on scoped decisions. The old renderer still receives internal views and invokes ranking. A profitable action can have no matching recipe. The old fixtures also retain an Ex conversion even when displaying another currency. Rebuilding screens around those assumptions would expose game and storage changes to every screen.

## Decision

### Package ownership

- The framework owns game knowledge, mechanical legality, conversion, valuation, planning, preferences validation and session transitions. Its public contracts must work in Node without Electron, a browser or a live provider.
- The desktop host composes the framework with adapters for Windows, clipboard, approved providers and local persistence. Domain code depends on interfaces. Adapters translate observations and execute authorised I/O. Shared UI components own visual behaviour.
- The renderer consumes a typed bridge and serializable public results. Keep internal engine views, SQLite handles, credentials, Node primitives and raw IPC outside the renderer. Check imports, re-exports, dependency cycles and forbidden deep imports automatically. Keep packages local to this repository.
- New framework capabilities follow ADR 0009 and must be justified by a concrete workflow. Keep routine evaluation offline, refresh manual except for the saved GGG exchange feed under R73 and private evidence local.

### Public workflow and trust boundary

- Define versioned requests, results and errors before migrating screens. Include evaluation identity, game and knowledge scope, accounting unit and evidence freshness where relevant. Validate senders and payloads at the host. Expose narrowly scoped operations. Reject unknown versions and stale responses, including delayed failures and writes after a rescan.
- Return one supported verdict with reasons and uncertainty. Craft must explain the action, consumed inputs, cost, risk, alternatives, conditional continuation and inspection stops even without a recipe. Clients display returned decisions. Never rebuild a ranking, infer a price or treat missing evidence as zero in the UI.
- Preserve the latest verified game scope. Report unsupported entities, versions and recovery options locally. Keep historical records readable without reviving retired mechanics. A retired reference currency cannot silently change the meaning of a threshold.
- Keep gameplay manual. No automated game inputs, background acquisition, unsolicited network refresh or runtime AI dependency.

### Desktop migration

Retain the compact dark styling and reusable assets. Design screens around the player's immediate decision. Record interaction and layout choices before expanding the screen set. Preserve keyboard access, focus return and clear non-colour verdict cues.

Use isolated profile copies for migration tests. Preserve compatible data, back up before changes and leave unsupported schemas untouched. Keep the v4 reference runnable through the parity review. Before deleting legacy code, account for each behaviour and retain equivalent regression coverage. Keep the original branch available for comparison.

## Consequences

The application can evolve independently of engine internals. Migrating a workflow requires a public contract, tests and a client example. Temporary coexistence ends after parity and upgrade checks. Existing product tickets retain their own acceptance criteria.

## Alternatives considered

Porting the old renderer directly would retain dependencies on internal state. Rebuilding financial logic in React would create a second decision engine. Maintaining two production clients indefinitely would duplicate regression work.
