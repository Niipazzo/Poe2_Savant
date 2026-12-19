# ADR 0008 — Independent game content and shared decisions

## Status

Accepted 2026-12-19 for [Framework v3](../framework-v3.md). Extends [ADR 0006](0006-framework-v1.md) and [ADR 0007](0007-framework-v2.md). Binding for new work. The roadmap tracks migration of existing exceptions.

## Context

The [v2 replay](../framework-v2-transition.md) changed builds on one patch. It exercised Manual Review with missing sale evidence and calculated some client results in a comparison helper. The manifest still pins the original seed. Named crafting rules survive in multiple consumers. Production desktop inspection lacks the outcome evidence supplied by the economic test.

## Decision

### Separate changes by what they require

- Content within a supported vocabulary changes through reviewed data. Never dispatch on English labels, name patterns or specific content IDs. Stable IDs identify records. Keep executable behaviour out of knowledge.
- A new behaviour extends a tested capability with declared inputs, effects, failure cases and compatibility. A new system may introduce a module behind a contract. Isolate provider formats, storage and client concerns at their boundaries.
- Resolve the latest verified release independently of the bundled catalogue. Validate the installed build, patch, league, package integrity, permissions, provenance, dependencies and capabilities before atomic activation. Unsupported scope blocks affected advice. An old release is never a fallback for current play.
- Distinguish complete replacements from deltas. Confirmed retirement excludes an identity and its dependents before selection. Keep the minimum retirement record and immutable historical evidence separately. Missing data alone never establishes retirement. Rollback cannot resurrect exclusions.

### Use one interpretation of the item and the money

- Read rarity, slot capacities, transitions and constraints from validated rules. The same action contract owns eligibility, intermediate state, consumed inputs, probability coverage, protections and stopping conditions. Preview, advice, search, recovery, simulation and returns consume it. Never assume independent rolls or fabricate missing odds.
- Carry currency identity and evidence scope with every financial amount. Convert through a shared bounded route policy. Explain route, age, liquidity, conflict and missing evidence. Changing the display currency or today's rates cannot rewrite confirmed expenditure.
- Value actual and hypothetical items through the same evidence contract. Distinguish asking prices, estimates and sales. Include misses, cost, forgone sale and risk limits. Popularity and personal goals may influence priorities only. Require Manual Review when material evidence is missing.

### Keep clients replaceable

Clients collect evidence and choices and render returned results. Framework contracts own decisions, alternatives, ranking, reasons and blocked pins. Carry evaluation identity through asynchronous work. Reject stale replies. Keep gameplay manual, refresh user initiated, private evidence local by default and routine evaluation offline without runtime AI.

## Alternatives considered

Maintaining special paths for familiar currencies leaves multiple places to update after a removal. An executable rules language would extend the trust boundary to imported content. Use a finite, extensible capability vocabulary with explicit rejection of unknown operations.

## Consequences

Every migration identifies the old path removed and tests parity plus safe failure. Keep the current desktop as an integration client and retain useful styles and tests. UI replacement and delivery to master are separate decisions. The [exit checks](../quality.md#framework-v3) require actual client outputs.
