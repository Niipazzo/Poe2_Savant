# ADR 0004: Modular application architecture and component boundaries

## Status

Accepted 2026-12-16

## Context

For [Q5](../product/gaps.md), the user answered “All recommended.” Crafting rules, strategies, prices and knowledge sources change independently. Players need a responsive inspection flow in the single Windows executable chosen in [ADR 0001](0001-tech-selection.md).

## Decision

Deliver Savant as a modular monolith. Run expensive calculations such as crafting simulations in background workers. Keep external providers replaceable by isolating provider-specific formats and access rules behind the consuming module’s interface.

| Module | Responsibility |
|---|---|
| Desktop & Overlay | Handle inspection hotkeys, display advice and collect player choices and manual craft results. |
| Item Parser | Convert inspected text into item properties and modifier observations, preserving unresolved text. |
| Modifier Registry | Match observations to known definitions and track unknown modifiers. |
| Crafting Engine | Apply crafting rules to determine legal actions, possible outcomes and supported probabilities. |
| Strategy Engine | Combine legal actions into alternative paths and identify when to stop or reassess. |
| Build Intelligence | Assess item and modifier relevance to builds and provide demand evidence. |
| Market Intelligence | Estimate values and costs from permitted market sources and cached observations, reporting evidence age and uncertainty. |
| Recommendation Engine | Compare selling now with crafting paths using demand, valuations, budget and loss risk. Explain the verdict or return Manual Review when evidence is insufficient. |
| Knowledge Management | Validate and apply compatible knowledge packages from the independent builder and handle optional personal imports through Savant. |
| Persistence | Store and recover local data, including sessions, knowledge and caches, under [ADR 0002](0002-local-persistence.md). |

During inspection, the parser and registry establish the item facts. The Strategy Engine uses the Crafting Engine to explore paths. The Recommendation Engine weighs those paths against the market and build evidence. The player performs any craft manually and reinspects the result. Ordinary inspection runs without the knowledge builder or an AI service.

## Consequences

A price change can alter the recommendation without changing which crafts are legal. A provider replacement must preserve the evidence and uncertainty its consumers need. Modules ship together, and worker calculations require coordination with the UI to keep results associated with the correct inspection.

## Alternatives considered

- Independently deployed services add startup and availability dependencies to local inspection.
- Combining mechanics, strategy and valuation in one engine makes it harder to test rule changes independently of market conditions.
