# 0011 — Public framework API before desktop expansion

## Status

Accepted 2026-12-19 for [Application v2](../application-v2.md). Extends [ADR 0009](0009-framework-v4.md) and [ADR 0010](0010-application-v1.md). The decision to retire the previous client at 05c0272 supersedes the coexistence and retirement sequence in ADR 0010.

## Context

Studio can inspect equipment but its host still assembles workflows from internal modules. The previous replay used a retired Workbench bridge. An independent consumer needs a complete supported contract for each workflow and a way to control release selection and resource lifetime.

## Decision

1. Publish supported framework and adapter entry points. A consumer must compile and run from outside the repository source tree without private imports, import-order tricks or Electron. Do not expose engine objects, database handles or renderer globals in public results. Check public declarations and transitive dependencies as well as direct imports.
2. Define input, result, error, version, compatibility, scope, cancellation and ownership rules for each capability. Verify requests and responses at trust boundaries. Preserve compatible callers or document migration and reject unsupported versions explicitly. Correlate results to their evaluation and release. Bind writes to current identity and revision and prevent duplicate financial or session changes.
3. Keep the framework responsible for eligibility, valuation, confidence, simulation, recovery and ranking. Clients display returned decisions and collect explicit intent. Keep provider protocols, storage, permissions, clipboard and Windows integration in adapters. Expose only authorised operations through isolated IPC.
4. One latest verified release governs active advice. Apply confirmed removals to all dependants, preserve receipts and exclude retired entities from play. Handle ordinary currency, crafting and build changes in reviewed data. A genuinely new operation needs a versioned capability and an unsupported-case test. Keep legacy unit interpretation at the historical import boundary. Never silently change the unit of a threshold.
5. Keep acquisition and game actions manual, refresh explicit except for the saved GGG exchange feed under R73 and evidence local. Missing evidence stays unknown. Use Manual Review when a decision cannot be supported. Keep build adoption separate from price observations. Reject incompatible updates without corrupting existing data or restoring excluded content.
6. Require the independent consumer checks in #138 before expanding Studio. Build all new surfaces on verified contracts. Never restore the retired renderer, preload, channels or test driver. Require packaged verification in #144. Use synthetic evidence for shared results.

## Consequences

The application can grow without exposing engine internals. Restoring specialist functionality waits for its contracts. Keep package boundaries enforceable with failing fixtures and require a headless example for each new public capability.

## Alternatives considered

Building screens first would make missing capabilities easy to bypass through internal imports. Reintroducing the old desktop as a test harness would recreate the dependency removed at 05c0272. A separate service process is unnecessary for proving a reusable local API.
