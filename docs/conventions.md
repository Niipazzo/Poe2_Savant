# Conventions

How code is structured, tested and committed in PoE2 Savant, and how open choices are settled.
Seeded by the yurops kit's `setup-project` from `templates/docs/conventions.md`; this page belongs to
the project now — edit it freely.

## Dependencies

Use TypeScript and npm for the Electron and React stack chosen in [ADR 0001](adr/0001-tech-selection.md). Explain new dependencies in the PR and commit package-lock.json with package.json.

## Code

Every code rule (principles, naming, architecture, errors, logging, async) is in
[code-quality.md](code-quality.md), a stamped copy of the kit's quality bar, and its stack pack in
`code-quality/` (`node.md`). Project-specific
deviations go in [Project rules](#project-rules) below, never into the stamped page.

## Tests

- The minimum per change and the test kinds (unit, `Smoke`, `E2E`):
  [code-quality.md#Tests — the minimum per change](code-quality.md) and
  [code-quality/testing.md](code-quality/testing.md).
- A change is done when the full build and the unit tests pass; the commands are in
  `agent/test.md`.

## Commits and branches

Use one branch and PR per GitHub issue, with tests in the same PR. Use codex/<id>-<slug> for Codex branches. Never commit directly on master. Start commits with type(<id>): summary. Reference the issue with Refs #<id>. Honour required checks and repository rules.

## Gaps

Read `gaps/` and `nightshift/gaps/` when present. Pending decisions bind future work unless superseded by project docs. Record choices in `gaps/<id>.md` under `## Session <date>` using the GitHub issue number.

`- [ ] G<n> (#<id>) Self-approved — <topic>: <chosen> (over: <alternative>; why: <reason>) → <docs/page.md#Heading>`

For unresolved decisions, stop the affected work and report the options. Do the same for data loss, migrations, security, credentials, breaking public contracts or spending money.

## Project rules

- Apply the [product decision rules](adr/0014-evidence-and-impact.md#product-decision-rules) when changing release scope, action identity, outcome coverage or currency handling. Track additions and specialized mechanics in their [product tickets](backlog.md#product-priorities).
- Follow [ADR 0014](adr/0014-evidence-and-impact.md) for valuation, retirement, crafting and acquisition. Compare evidence on a common basis, charge fees once and verify predicted impact against resolved behavior. Include the relevant [adverse cases](quality.md#audit-regression-cases) in the affected task.
- Work on dev by [individual task](backlog.md). Follow [ADR 0013](adr/0013-decision-ownership.md). Identify the framework owner of each changed decision. Keep client presentation, provider translation and trusted operations separate. Record [decision checks](quality.md#decision-checks) with each affected issue.

- Apply [ADR 0006](adr/0006-framework-v1.md) to all new work. Review for named content in engines, duplicate rules, stale scope and unverified evidence. Require a data-only change test for each migrated content type.
- Apply [ADR 0007](adr/0007-framework-v2.md) to framework and client changes. Verify headless behavior, one source of decisions, stable identities and scope. Check the [v2 exit criteria](quality.md#framework-v2).
- Apply [ADR 0008](adr/0008-framework-v3.md). Require data-only content tests, one interpretation of item changes, scoped financial evidence and decisions returned by the framework. Check [v3 exit criteria](quality.md#framework-v3).
- Apply [ADR 0009](adr/0009-framework-v4.md). Review capability compatibility, shared transitions, evidence quality and client independence against the [v4 checks](quality.md#framework-v4).
- Apply [ADR 0010](adr/0010-application-v1.md) to desktop replacement work. Require public contracts, validated IPC, manual acquisition and preserved user data. Check [Application v1 criteria](quality.md#application-v1).
- Preserve [ADR 0011](adr/0011-application-v2.md), [ADR 0012](adr/0012-framework-v5.md), the [public client controls](quality.md#application-v2) and [replacement checks](quality.md#framework-v5). Keep master promotion separate.

- For routine choices above 90% confidence, take the recommended option and mark it Self-approved with a reason. Surface lower-confidence questions for a decision. Explicit approval gates remain in force.
- Work test-first to make valuation and risk rules independently checkable.
- Use GitHub Issues. Outside Application v2, Application v1 and the framework milestones, target master. Automated delivery may merge eligible changes subject to approvals and required checks.
