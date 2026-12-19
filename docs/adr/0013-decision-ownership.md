# 0013 — One decision owner across consumers

## Status

Accepted on dev. Extends [ADR 0012](0012-framework-v5.md). The [backlog](../backlog.md) tracks known differences between this rule and the implementation.

## Context

A standalone consumer can evaluate staged build targets while Studio evaluates equipment against archetypes. The two paths can disagree about a substitute or budget. A single final verdict can hide different probabilities, charges or exclusions. The [baseline evidence](../framework-v5-transition.md) covers synthetic replacements and leaves interrupted activation untested.

## Decision

For each decision below, expose one authoritative framework operation to both standalone and hosted callers. Multiple public entry points may adapt inputs to it. Studio presents results and requests work. Hosts select permitted sources and policies. Neither may reconstruct eligibility, scoring, prices or fallback advice.

| Owner | Inputs that must stay explicit | Results consumers share |
| --- | --- | --- |
| Currency | Resource IDs, denomination, scope, timestamp, route evidence and fees | Amount, conversion path, freshness and refusal reason |
| Crafting | Observed state, protected properties, reviewed effects, eligible pools and weights | Legal transitions, resulting state, probability or unknown, resource quantities |
| Builds | Reviewed viability, stage, budget with unit, substitutes and item facts | Fit, missing goals and target ranking. Demand remains a separate observation |
| Valuation | Comparable evidence, sale status, currency and selected policy | Gross, deductions, net, uncertainty and reasons |
| Strategy | Legal outcomes, costs, budget and immediate sale alternative | Ranked choices, recovery and stop reasons |

- Resolve provider aliases at ingestion and historical aliases when reading receipts. Carry stable identities into decisions. Display labels cannot select rules or units.
- Change ordinary content in reviewed data. A genuinely new effect needs an explicitly versioned trusted operation with legal, illegal and unsupported examples. Packages and renderers cannot supply executable handlers.
- Bind decisions to the verified release and knowledge revision. A standalone calculation with caller-supplied evidence must disclose its assumptions. Revalidate it against active scope before recommending expenditure. Reject unsupported features before side effects.
- Review removals with their dependants. Preserve confirmed exclusions through rollback. On restart after interruption, expose one coherent revision or block advice. Preserve original receipts and pending manual sessions. Revalidate pins before new spending.
- When evidence is insufficient, explain the missing input and return Manual Review. Never manufacture prices, probability or game actions.

## Consequences

Each changed decision needs [cross-consumer checks](../quality.md#decision-checks). Differing capabilities require explicit diagnostics. Existing entry points can remain compatible. Full release selection may occur on startup. Reviewed changes within the release must invalidate stale work immediately.

## Alternatives considered

Maintaining separate scoring implementations makes identical inputs hard to compare. Forcing all consumers to start the desktop runtime would defeat independent use. Shared operations preserve both independent use and consistent decisions.
