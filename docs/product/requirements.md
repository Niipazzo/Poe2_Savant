# Requirements

## Current work

Use the [prioritized issue queue](../backlog.md#audit-follow-ups), [decision ownership](../adr/0013-decision-ownership.md) and [evidence and impact rules](../adr/0014-evidence-and-impact.md) on dev. Preserve existing requirement IDs and product acceptance criteria. The [audit cases](../quality.md#audit-regression-cases) specify additional checks for affected decisions.

## Milestones

### Framework v5 — Baseline

[Twelve phases](../framework-v5.md) extend the verified Application v2 baseline on dev. Apply [ADR 0012](../adr/0012-framework-v5.md) and [replacement checks](../quality.md#framework-v5). Preserve all product IDs and acceptance criteria.

### Application v2 — Baseline

[Thirteen phases](../application-v2.md) establish public framework workflows before expanding Studio. Apply [ADR 0011](../adr/0011-application-v2.md) and [phase checks](../quality.md#application-v2). Keep existing product IDs and milestone acceptance criteria.

### Application v1 — Retired desktop baseline

[Ten phases](../application-v1.md) establish the replacement Windows client. Apply [ADR 0010](../adr/0010-application-v1.md) and the [parity checks](../quality.md#application-v1). Preserve product IDs and M1–M5 acceptance criteria.

### Framework v4 — Baseline

[Ten phases](../framework-v4.md) consolidate the framework before product expansion and UI replacement. Apply [ADR 0009](../adr/0009-framework-v4.md) and the [graduation checks](../quality.md#framework-v4). Existing requirement IDs and product milestones remain stable.

### Framework v3 — Baseline

[Nine phases](../framework-v3.md) precede further M2 expansion. Require independent releases, one crafting interpretation, scoped money and evidence-backed valuation through interchangeable clients. See [ADR 0008](../adr/0008-framework-v3.md) and [exit checks](../quality.md#framework-v3). Product requirement IDs and M1–M5 remain stable.

### Framework v2 — Baseline

[Nine phases](../framework-v2.md) precede further M2 expansion. Headless and packaged clients must agree on domain decisions and reasons after a data-only expansion through the production release workflow. See [ADR 0007](../adr/0007-framework-v2.md) and [exit checks](../quality.md#framework-v2). Product requirement IDs and M1–M5 remain stable.

### Framework v1 — Baseline

[Seven migration phases](../framework-v1.md) supply the v2 baseline. The same executable must accept a verified league transition through knowledge updates and exclude superseded content from active decisions. See [ADR 0006](../adr/0006-framework-v1.md).

### M1 — Usable crafting assistant

The player can launch Savant, inspect supported equipment, discover unfamiliar modifiers, evaluate an initial set of crafting strategies, provide missing price information and follow a crafting session through multiple inspections.

The milestone remains useful without comprehensive automated market pricing or AI services.

### M2 — Comprehensive crafting intelligence

The player can evaluate advanced crafting mechanics, inspect modifier pools, compare branching strategies, understand probabilities and risks, review discovered modifiers and maintain crafting history.

Comprehensive league coverage is the target. Missing or unverified mechanics remain explicitly visible.

### M3 — Market and build intelligence

The player receives evidence-based equipment valuations, build-specific demand information, improved craft targeting and historical profitability analysis.

External data capabilities depend on permitted and reliable provider access.

### M4 — Continuous knowledge acquisition

The player can expand Savant through guides, transcripts, automated discovery and validated knowledge packages with configurable AI expenditure.

### M5 — Market opportunity assistant

The player can identify potentially underpriced equipment, receive alerts and evaluate purchasing opportunities using existing valuation and crafting capabilities.

M1–M4 comprise the intended crafting intelligence product. M5 represents the subsequent trading expansion.

## Requirements by area

- [R1–R39 · Item inspection, modifiers and crafting](requirements-crafting.md)
- [R40–R70 · Builds, markets, recommendations and crafting sessions](requirements-market.md)
- [R71–R102 · Persistence, AI, overlay and market opportunities](requirements-platform.md)
