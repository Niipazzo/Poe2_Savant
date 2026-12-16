# ADR 0005: Independent knowledge builder and optional personal imports

## Status

Accepted 2026-12-16

## Context

For [Q9](../product/gaps.md), the user answered “All recommended.” This approved an independent knowledge builder and optional personal imports through Savant. Players should be able to reuse validated strategies without repeating the original extraction or configuring an AI provider.

## Decision

- **M1 (R88)** Keep inspection, calculations and known strategy recommendations in the modular desktop application. They use local knowledge and deterministic rules. Gameplay makes no AI calls and requires neither the builder nor a running acquisition service.
- **M4 (R80–R86, R92)** Run knowledge acquisition independently of gameplay. The builder can discover permitted sources on a schedule, process guides, permitted transcripts and notes, and produce validated, versioned packages with source attribution. Savant accepts these packages and offers optional personal imports through the same review process.
- **M4 (R87)** Check compatibility, completeness and deterministic crafting rules before activation, including for personal imports. Only validated knowledge from approved sources may activate automatically. Quarantine conflicting, incomplete or unverified candidates for review. Keep activation history and support rollback.
- **M4 (R89–R91)** Prefer deterministic extraction. AI is disabled until configured, with zero paid allowance by default. Enforce spending and per-source token limits before processing and report usage and cost by source and task.

## Consequences

The [portable desktop executable](0001-tech-selection.md) can consume new knowledge independently of its release cycle. [Local state](0002-local-persistence.md) must retain enough information to restore a previous activation. Package producers and Savant must agree on compatibility and [record metadata](../product/requirements-platform.md#knowledge-record-metadata).

Check the boundary defined by [R80–R92](../product/requirements-platform.md#knowledge-acquisition-and-ai) by importing a validated package with AI disabled and completing a crafting session with zero AI calls. Import a contradictory personal note and confirm it remains quarantined. Activate a compatible update and roll back to the prior version.

## Alternatives considered

- Rebuilding knowledge on every desktop duplicates processing costs and makes players responsible for acquisition.
- Calling AI during inspection makes gameplay depend on provider availability and breaks the zero-token requirement.
- Accepting packages exclusively prevents players from contributing personal notes through Savant.
