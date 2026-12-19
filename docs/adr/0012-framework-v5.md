# 0012 — Independently usable capabilities and replaceable providers

## Status

Accepted 2026-12-19 for [Framework v5](../framework-v5.md) on dev. Extends [ADR 0011](0011-application-v2.md). These rules govern v5 implementation. [Runtime documentation](../runtime.md) describes the existing contract until each capability ships.

## Context

Application v2 demonstrated agreement between an external client and packaged Studio. Both still use an application-sized runtime. Provider choice depends on internal composition, bundled content has a separate generation path, and reviewed changes take effect after restart. A league transition should exercise the public contracts without requiring the UI to know the mechanics.

## Decision

1. Publish independently usable currency, market, crafting and build capabilities. Document required inputs, dependencies, scope, outputs, errors, versions, cancellation and ownership. Validate requests and replies at trust boundaries. Maintain the v2 consumer or provide an explicit migration. Keep renderer imports and OS permissions within existing boundaries.
2. Let trusted hosts select authorised providers and valuation policies through supported exports. Preserve identity, scope, provenance, timestamps, confidence and failure reasons. Keep network refresh explicit. No arbitrary code, file handles or callbacks may cross into a renderer or reviewed content.
3. Use stable IDs and explicit denominations throughout active decisions. Interpret legacy aliases only at historical ingestion boundaries. Never silently reinterpret a budget or payment. Require a supported conversion path for financial advice. Separate asks, estimates, confirmed sales, build fit and demand.
4. Use one validated content contract for bundled and external data. Ordinary changes to costs, eligibility, weights, recipes, actions and build viability belong in reviewed data. A new mechanic outside existing semantics requires a trusted versioned operation with positive and unsupported examples. Keep game names out of generic decision paths.
5. Enforce the latest verified release and declared capabilities before any side effect. A confirmed exclusion invalidates dependants and survives rollback. Retain historical receipts without making retired content playable. Missing or incompatible evidence requires Manual Review.
6. Bind activation to the reviewed digest and current parent. Publish one coherent scope, invalidate superseded evaluations and reject stale writes. Preserve pending manual sessions and revalidate their pins before further spending. Recover safely after interruption. Never automate a game action.
7. Keep orchestration responsible for lifecycle and coordination. Capability owners decide eligibility, valuation and ranking. Verify isolated teardown and public replacement using [the phase checks](../quality.md#framework-v5).

## Consequences

The application can retain its current workflow while independent consumers use smaller contracts. Existing trusted providers can be swapped without rebuilding. New semantics still require code and compatibility evidence. An authoring UI, live data access, model training and distribution remain separate decisions.

## Alternatives considered

Continuing with replay-only provider selection would leave external integration untested. Executable knowledge packages would expand the trust boundary. A desktop rewrite would discard a working regression consumer.
