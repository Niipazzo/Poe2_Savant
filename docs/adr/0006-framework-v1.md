# ADR 0006 — Current game rules and replaceable domain components

Accepted 2026-12-18. Applies immediately to new work. [Framework v1](../framework-v1.md) tracks migration of existing behaviour. Extends ADRs 0004 and 0005.

## Decision

Keep one desktop application. Separate application workflows, domain engines, active knowledge and infrastructure. Give each independently changing responsibility a typed contract that accepts fixtures. Keep provider formats, file paths and SQLite behind adapters. Workers and screens use the same domain contracts. Screens render resolved choices and reasons. They cannot decide legality, currency conversion or valuation.

### One active ruleset

Resolve the latest verified game build, patch, league and compatible knowledge revision once per evaluation. A known newer build invalidates prior gameplay rules immediately, even while research is pending. Never infer compatibility from a default patch. If scope is unknown, mismatched or stale, show Manual Review with the reason for affected advice. Bind caches and worker results to their originating context and reject stale results.

Historical captures, confirmed costs, corrections and sessions keep their original evidence and units. Historical analysis may replay recorded observations. It cannot activate old gameplay mechanics or silently use today's rates. Remove obsolete execution paths and references from active knowledge. Preserve history without destructive migrations.

### Knowledge lifecycle

Use stable IDs for entities and references. Names are display labels. Validate schemas, source permissions, provenance, scope, completeness, operation support and dependencies before atomic activation. Keep personal imports distinct from verified mechanics. Only distribute permitted data. Keep gameplay offline-capable without runtime AI and price refresh manual.

A confirmed removal or deprecation immediately excludes the entity and invalidates affected actions, recipes, inherited targets, recommendations and caches. Recompute unaffected alternatives. If replacement validation fails, keep affected advice unavailable. A missing feed row or partial import alone cannot establish removal. Quarantine unexplained changes. A rollback must pass current compatibility and removal checks, including after restart.

### Engine contracts

- Currency providers supply normalised observations. One conversion service accepts arbitrary registered source and target IDs. Return evidence, route, time, liquidity and confidence or an explicit unavailable result. Preserve market boundaries and historical rates. Display units are preferences.
- Parsing, eligibility, crafting, simulation and valuation resolve the same equipment and modifier identities. Model actions with declarative conditions, costs, operations, restrictions and outcomes. Route search asks the engine for legal actions. Do not dispatch on named content, including IDs, labels and regex lists.
- Recipes and strategies compose goals, conditions, steps, recovery and stop rules. Keep legal mechanics independent of player targets, financial evidence and risk. Never silently replace a pinned route. Keep all game actions manual.
- Builds reference archetypes, slot requirements, interactions, weighted preferences and viability evidence. A nerf revises the supported assumptions. Ignored or removed builds contribute nothing. Popularity, viability, asks and confirmed sales remain separate signals.
- Add a typed, tested operation for genuinely new behaviour. Reject unknown operations safely. Knowledge contains data only. Ordinary content updates must work without recompilation.

## Consequences

New integrations require contract tests. Each migration phase must demonstrate replacement or removal using fixtures and retire superseded logic. Deliberately unsupported cases may reduce recommendation coverage until verified. The [transition check](../quality.md#framework-v1) is the milestone exit criterion.

This decision supersedes legacy support and patch defaults in #6 G2, #33 G1/G3 and #37 G2. Evidence, licensing and uncertainty safeguards remain binding. ADR 0005 rollback is restricted to compatible current knowledge.
