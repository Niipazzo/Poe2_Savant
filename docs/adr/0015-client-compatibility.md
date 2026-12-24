# ADR 0015 — Client compatibility after Steam updates

Accepted on dev. Revises the build rule in [ADR 0006](0006-framework-v1.md) and clarifies [ADR 0007](0007-framework-v2.md).

## Decision

Keep the installed Steam build and the reviewed knowledge release as separate identities. The detection adapter supplies evidence. The framework owns compatibility. Consumers must not add build allowlists or infer support from a patch prefix.

| Evidence | Permitted use |
| --- | --- |
| Stable installation of the pinned release | Apply the reviewed scope and capability checks. |
| Newer stable Steam build with the same full production version confirmed after installation | Automatically reuse the reviewed release under the same checks. Keep the actual build in evaluation keys. |
| Changed production version in the same major and minor family, bundled profile | Use a separate market scope keyed by full client version and league. Collect observations and price evidence. Do not apply earlier crafting rules or carry manual rates across versions. |
| Missing, ambiguous, stale or incompatible evidence | Withhold affected advice. Preserve public exchange browsing and raw capture where the existing capability and scope checks permit it. |

For a new Steam ID require a single stable installation, a completed update and the latest production startup marker in that installation’s Client.txt. The marker must postdate Steam’s LastUpdated and cannot be in the future. Read a bounded tail locally. Retain no log lines, player details or chat. Never accept a tag from clipboard text or treat a newer ID alone as evidence. If detection fails, retry during normal checks.

Full version equality is a compatibility assumption for same-tag hotfixes. It cannot detect silent server changes. A confirmed removal, invalidation, blocked package, retired entity, league mismatch or unsupported revision still overrides eligibility. For a changed version, review dependencies and retire affected content in the knowledge release. Do not infer which rules survived from version numbering. Require reviewed coverage before enabling those gameplay decisions. Do not change the pinned build or rewrite historical evidence to match an installation.

A player can record an explicit manual payment during same-family market-only compatibility. Require matching before and after scans, current installation and league, an active currency and base, and no pinned route. Keep the outcome unverified and block recommendations as before. Reject stale or duplicate requests.

Re-evaluate on installation changes. Reject stale evaluations, worker results and session steps. Workers obtain installation identity from their creator, never from a result key. Preserve independent approval, provenance and anti-rollback checks for release packages.

See [regression cases](../quality.md#client-compatibility).
