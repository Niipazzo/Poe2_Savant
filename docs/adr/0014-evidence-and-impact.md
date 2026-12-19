# 0014 — Compare evidence consistently and preview the effects of retirement

## Status

Accepted on dev. Extends [decision ownership](0013-decision-ownership.md). The [audit queue](../backlog.md#audit-follow-ups) tracks implementation. These rules describe required behavior.

## Context

Two in-memory probes at 59d7137 exposed gaps in the [existing replay evidence](../decision-verification.md). A matching estimate and confirmed sale of 40 produced the same net amount in two consumers, but only one reported a conflict. Removing nine IncreasedLife records disabled two builds that the review omitted.

## Decision

### Valuation

The valuation owner establishes scope, correction history, freshness, original units and whether each observation is gross or net. Compare like amounts in a common unit and on the same fee basis before determining conflict. Preserve receipts and distinguish asks, estimates, checks and sales. A fee applies once to proceeds. Switching policy alone cannot turn equivalent evidence into a contradiction.

Return the selected evidence, gross value when known, deductions, net value, confidence and reasons. Missing conversions or an unknown fee basis that could change advice require Manual Review. Use the same evidence decision for inspection, simulated sale outcomes and recovery. Hosts may select supported policies. Renderers format the result.

### Retirement and patch review

Review and activation must interpret the same identities, exclusions and dependency rules. Compare effective outcomes before and after the proposal. Include modifier groups, alternative goals, interactions, protected and forced groups, container prerequisites, recipe choices and downstream build or strategy decisions.

Identify which outcomes change, which lose their last viable option and which have insufficient evidence. Show the dependency path and any surviving substitute. An omitted fact needs investigation. Only confirmed retirement can establish a lasting exclusion. Preserve history and reject a stale review when the parent or candidate changes.

### Crafting and acquisition

One transition result governs legality, inputs, resulting state, probability or uncertainty, and stop reasons for equivalent requests. Consumers may request less detail. An unsupported request must identify the missing capability. A rescan takes precedence over a projection. Keep roll counts, eligible variants, rarity changes and follow-up actions in reviewed content wherever the existing operations support them.

A maintainer must be able to trace a candidate fact to permitted evidence, reproduce the proposed change and review it before activation. Keep acquisition separate from gameplay. Apply scope, provenance, freshness and cancellation checks to each concrete source as appropriate. Document offline exceptions and preserve explicit refresh.

## Consequences

The [acceptance cases](../quality.md#audit-regression-cases) compare reasons, confidence and affected records as well as amounts. Existing player checks remain open. No new provider access, schema migration or breaking API change is authorized by this decision.

## Alternatives considered

Comparing only final verdicts missed the fee conflict. Walking explicit record references alone missed group-level dependencies. Both checks remain useful alongside comparisons of effective decisions.
