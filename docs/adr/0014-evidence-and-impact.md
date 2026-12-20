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

### Product decision rules

The [product queue](../backlog.md#product-priorities) tracks these requirements. The [product regression cases](../quality.md#product-regression-cases) cover the two failures observed at 616bc63.

- **Release scope.** Resolve the parent under its own scope and the candidate under its proposed build, patch and league. Use activation rules without changing active state. Compare effective eligibility even for unchanged dependencies and directly edited builds. Report missing record kinds separately from unusable records. Bind approval to the parent, scope and exact candidate.
- **Action identity.** Resolve shorthand and variant once to a canonical ID before checking eligibility, input availability or retirement. Listing, preview, simulation and search use that ID. A sibling withdrawal propagates only through a declared dependency. Display labels never select behavior.
- **Returns.** Use the detailed transition for charges, losses, recovery, probability and rescan boundaries. Keep a projection available when supported. Withhold profit recommendations if missing prices, probabilities or failure outcomes could change the decision.
- **New knowledge.** Distinguish additions, edits, omissions and confirmed withdrawals. Stage new identities and dependencies together with permitted provenance. Reject collisions and quarantine unsupported operations. Keep verified operations in data and isolate new semantics in trusted handlers.
- **Currency.** Translate historical aliases at import or presentation. Preserve receipt units. Require explicit IDs for current accounts, conversions, limits and payments. Treat an unresolved ID or withdrawn rate as missing evidence.

## Consequences

The [acceptance cases](../quality.md#audit-regression-cases) compare reasons, confidence and affected records as well as amounts. Existing player checks remain open. No new provider access, schema migration or breaking API change is authorized by this decision.

## Alternatives considered

Comparing only final verdicts missed the fee conflict. Walking explicit record references alone missed group-level dependencies. Both checks remain useful alongside comparisons of effective decisions.
