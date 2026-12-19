# Offline framework workflows

[Phase 1](framework-v2.md) implements the client boundary in [ADR 0007](adr/0007-framework-v2.md). Import the TypeScript entry point from `src/framework.ts`. The desktop supplies detected game metadata, activated knowledge, observations, storage, timers and UI. A Node caller can supply the same inputs from memory.

## Inspect and price

1. Pass an Environment with the activated knowledge, detected game and selected market scope to `inspectText(text, env)`. On an Item result, use its inspection. For an already parsed Equipment use `inspectEquipment(item, env)`. Preserve other parse statuses. Display the preliminary item, checks, exclusions and explanation while waiting for evidence.
2. Keep one `evaluationGate()` per independent result stream. Call `begin(inspection.context.key)` before each lookup, including a rescan of the same item. Reinspect when the context changes. Check `accepts(id)` before committing a reply and again after any asynchronous persistence. Discard stale failures too.
3. Call `priceInspection(inspection, request)` with [scoped currency evidence](currency-service.md) for the same league and patch, profiles, scan ID, source, session, time in milliseconds and newScan flag. Use false for a rate refresh. Optional local comparables and signals come from adapters. A mismatched scope withholds routes. Render the decision and reason, eligible advice, view.unavailable, budget and report. Refresh at expiry when finite. Keep the report private because it contains item text.
4. Persist the returned session when changed. Use `sessionCommand` for explicit player operations including confirmation and correction. Reject stale session revisions before dispatch. Invalid commands throw and leave the prior state unchanged. A staged change needs reconciliation. Unknown spending blocks further budget advice.

## Craft and compare

Use `compareRoutes(priced)` for ranked next steps. An absent result means no comparable advice. The renderer and workers use the browser-safe subset in `src/craftWorkflows.ts`. It exposes rankNext for transferred view, advice and next-step inputs, startTree and simulate for branching, plans for return scenarios and compareReturns for ranking them. Carry the evaluation identity across worker calls. Gameplay remains manual.

## Repeat the check

Run `npm run test:e2e`. The reviewed-build fixture imports a private synthetic change, removes Greater Essence of the Body, scans the magic Rough Greaves and runs the same inputs through a separate Node process. The test compares exclusions, advice, ranked options, decision and the full evidence report. The Node probe takes scan and market JSON on stdin and opens the same reviewed profile. It needs no desktop, game or network.

Load the [approved release](release-manifest.md) before importing catalogues. Pass the detected build to loadKnowledge and retain the manifest and revision on market evidence. See [stable identities](stable-identities.md) for acquisition and reviewed labels. See [currency conversion](currency-service.md) for phase 4.

## Crafting and valuation

Compose actions from supported conditions, costs and effects. A forced group does not certify tier odds. Destructive changes require inspection. Recipes can introduce new IDs and rank alternatives by priority. A new effect outside the vocabulary still requires an implementation.

Use priceInspection with scoped market evidence for equipment valuation even without a strategy. Use ordinary scoped sales and reviewed coverage for production economic comparisons. The explicit outcomes option remains available to trusted callers with a complete probability model and values for each reachable tier. Missing or conflicting evidence blocks spending advice. A listing is an ask. The packaged replay records synthetic sales through the regular market commands.

Use sessionCommand with target or route to persist a choice and null to release it. Goals apply on matching source, class, base and level. A changed context can block a pin until reviewed. See the [Windows transition check](framework-v2-transition.md).

## Reviewed outcomes

An action can declare coverage with a reviewed source and the exact list of eligible tier IDs for a flat weighted draw. Confirmed weights and exact matching are mandatory. Pin and save Sale observations for the source and resulting items. Market reads supply comparable sales matched on class, base, level, rarity, properties, restrictions, non-affix modifiers and sorted tier IDs with rolled values. Generated names are ignored. Fixed-roll additions are supported. Ranged or tag-changing additions and incomplete evidence leave returns unknown. Manual gameplay and financial limits remain binding.

## Client results

Use runInspection with a scoped environment, request and an asynchronous evidence reader, or finishInspection after a prepared scan. Both return workflow with the financial decision, valuation, economics, route keys, veto reasons, protected indices and a projected first action when an eligible target is available. Electron exposes the same result via BenchState.workflow. Use sessionCommand and the evaluation gate for edits. Never reconstruct recommendations in an adapter.

## Framework v4 evidence and decisions

Both clients complete a prepared inspection through `finishInspection`. The caller supplies scoped observations and may provide local comparison and signal readers. The workflow consults these readers only for compatible evidence or eligible scans, respectively. Return-panel drafts are evaluated in the framework by `evaluateDraft`.

A ValueProvider returns observations for a context, state signature and currency ID. `resolveValue` prioritises confirmed sales, reviewed ranges and confirmed estimates in that order. Asking prices alone cannot establish value. Stale, unconfirmed or foreign evidence is excluded. Incompatible bounds at the selected priority cause abstention. Use `stateKey(item, view, addition, true)` for a variable tier's range signature. A pricing adapter may supply bounds in MarketEvidence. The default local sale store supplies exact sales only.

Render workflow.intervals and workflow.recoveries alongside the decision. For variable ranges, the reported scenario uses the lower endpoint. A nonzero interval forces Manual Review. Recovery is a conditional plan, never permission to apply a second craft without observing the first result.
