# ADR 0015 — Client compatibility after Steam updates

Accepted on dev. Revises the build rule in [ADR 0006](0006-framework-v1.md) and clarifies [ADR 0007](0007-framework-v2.md).

## Decision

Keep the installed Steam build and the reviewed knowledge release as separate identities. The detection adapter supplies evidence. The framework owns compatibility. Consumers must not add build allowlists or infer support from a patch prefix.

| Evidence | Permitted use |
| --- | --- |
| Stable installation of the pinned release | Apply the reviewed scope and capability checks. |
| Newer stable Steam build with the same full production version confirmed after installation | Automatically reuse the reviewed release under the same checks. Keep the actual build in evaluation keys. |
| Newer production tag within the bundled major and minor family | Resolve the reviewed family definitions for the release league. Keep the actual client version for market observations, sessions and rates, and the Steam build for raw scans. Unknown modifiers and conflicts require Manual Review. |
| Missing, ambiguous, stale or incompatible evidence | Withhold affected advice. Preserve public exchange browsing and raw capture where the existing capability and scope checks permit it. |

For a new Steam ID require a single stable installation, a completed update and the latest production startup marker in that installation’s Client.txt. The marker must postdate Steam’s LastUpdated and cannot be in the future. Read a bounded tail locally. Retain no log lines, player details or chat. Never accept a tag from clipboard text or treat a newer ID alone as evidence. If detection fails, retry during normal checks.

Full version equality is a compatibility assumption for same-tag hotfixes. It cannot detect silent server changes. A confirmed removal, invalidation, blocked package, retired entity, league mismatch or unsupported revision still overrides eligibility. For a changed version, review dependencies and retire affected content in the knowledge release. Do not infer which rules survived from version numbering. Require reviewed coverage before enabling those gameplay decisions. Do not change the pinned build or rewrite historical evidence to match an installation.

Only the framework projects the confirmed client scope to the reviewed family. A forward patch number or later production suffix requires a newer verified Steam build. Custom releases retain their strict checks. The reuse assumption does not verify new mechanics or prove that unchanged definitions remain correct.

## Local modifier reconciliation

The framework owns the effective modifier definitions. Use `reconcileScans` to project the active reviewed pool for a confirmed installation. Journal checks, item analysis, simulations and crafting advice must consume that same projection. Keep the approved release immutable. Keep market and profile identities separate from the revision used to invalidate item evaluations.

- Use advanced game scans from the local inspection journal. A manual paste, listing, OCR result or unknown installation cannot supply a correction. The game capture path provides local evidence, without authenticating clipboard contents.
- Match the Steam build, league, item class, exact base, side, named modifier, ordered stat lines, applicable tags and eligibility. Require one matching definition, a displayed tier and a legal item. Exclude ambiguous, quality-modified, catalyst-influenced and special items from automatic corrections.
- Use explicit complete ranges for variable rolls. A fixed value can confirm a tier only when the imported line matches exactly. Keep weights, level requirements, exclusive groups, tags and pool membership unchanged.
- Record each accepted observation with its scan ID, time, source, scope, definition ID, reference revision, tags, tier, lines, bounds and decision in local storage. Preserve originals and prior check history. Reconstruct the projection from original evidence on restart. Never treat a previous correction as independent evidence.
- Reconcile the affected base on every new game scan. Replay the current build and league on startup, client recovery, league change and knowledge activation. Include previously verified and conflicting scans. On disagreement with another eligible game observation withdraw the local correction and require Manual Review. Preserve unknown modifiers for later coverage.
- Keep corrections local. Never export them as reviewed rules or promote a scan to trusted input for generation statistics.

To resume a previously blocked session, rescan the identical item on the same installation, version, account, source and league. Preserve the step history. Do not rebind pending payments or pinned routes.

Re-evaluate on installation changes. Reject stale evaluations, worker results and session steps. Workers obtain installation identity from their creator, never from a result key. Preserve independent approval, provenance and anti-rollback checks for release packages.

See [regression cases](../quality.md#client-compatibility).
