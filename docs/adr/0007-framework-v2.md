# ADR 0007 — Framework ownership and release-independent clients

## Status

Accepted 2026-12-19 for [Framework v2](../framework-v2.md). Extends [ADR 0004](0004-modules.md) and [ADR 0006](0006-framework-v1.md). Binding for new work. Existing exceptions are migration work tracked in #90–#98.

## Context

The [v1 evidence](../league-transition.md) demonstrates reviewed data changes. Production still pins a compiled release, the desktop assembles decisions, recipes require known templates and the strategy resolver accepts a single identity. The next expansion must be testable on unchanged clients.

## Decision

### Own decisions in the framework

Expose typed inspection, price, simulation, planning, comparison and explanation workflows to the desktop and a headless client. Given equivalent scoped input, evidence, preferences and time, both return equivalent decisions, identities, uncertainty and reasons. Missing or unsupported inputs yield explicit reasons. The framework enforces exclusions and protections before results leave it.

Keep Electron, React, hotkeys, clipboard, OCR transport, provider formats, file paths and SQLite behind application or infrastructure adapters. The domain can run offline without those dependencies. Clients may acquire input and present results. Keep orchestration shared. Introduce a contract where implementations or policies vary independently. Avoid wrapping every function.

### Resolve one verified scope

Resolve a trusted, replaceable manifest against the detected game build. Bind build, patch, league, knowledge revision and required capabilities to activation, evaluation, caches, observations, worker replies and rollback. Validate provenance, permissions, integrity and compatibility before atomic activation. Never let a manifest authenticate itself. An unverified newer build blocks affected advice even if old data remains available.

Use stable identities for classes, bases, modifiers, currencies, actions, recipes, strategies and builds. Labels can change. Apply confirmed exclusions transitively before selection, including during failed imports and rollback. Recompute unaffected choices. Never use historical identities to enable active gameplay. Preserve original evidence, currencies, corrections, personal goals and recorded costs.

### Separate content, mechanics and policy

- Reviewed data may define new identities, supported class semantics, conditions, costs, operations, weights, recipes, recovery, strategy priorities, build relationships and viability. No executable knowledge. A genuinely new behavior requires a tested, trusted handler. A provider change belongs in an adapter.
- Use one source of legality and outcomes across previews, advice, search, simulation and returns. Avoid dispatch on content names, fixed IDs and label patterns. Keep destructive-action safeguards explicit. Reject unsupported rules safely.
- Allow multiple independent strategies. Filter inactive records before selection. Resolve competing goals deterministically and explain ranking. Explicit choices survive refresh. A blocked pin requires an explanation and explicit release.
- Carry currency ID and scope with monetary amounts. Use one conversion contract for evidence, costs, thresholds, budgets, historical evaluation and display. Accounting and display defaults remain preferences. A missing conversion remains unknown.
- Price equipment independently of strategy coverage. Keep observed asks, realised sales, build viability, popularity, player preferences and probabilities distinct. Compare outcomes against selling now, including misses, spending and risk. Never infer profit from missing evidence or turn popularity alone into price. Use Manual Review where support is insufficient.

### Preserve player control

Keep gameplay manual and offline-capable without runtime AI. Refresh prices only on request. Respect provider permissions and keep private observations local by default. Preserve existing migration and backup safeguards.

## Alternatives considered

Continuing to coordinate decisions separately in each client would duplicate safeguards. Compiling a template for every new recipe would require releases for routine maintenance. Allowing scripts in knowledge would blur the trust boundary. Separate network services would add deployment and offline costs without a demonstrated need.

## Consequences

The application can be replaced independently. Domain tests must run headlessly. Each migrated responsibility needs contract tests for supported changes and safe failures. A new mechanic or provider can require code in its own boundary. The [exit test](../quality.md#framework-v2) requires the same production loading path on both clients with no rebuild between snapshots. A probe that replaces release selection cannot satisfy that gate.
