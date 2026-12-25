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

Check new game scans against the active definitions. Replay pending observations for the same Steam build and league at startup, after build recovery and on knowledge or league changes. Preserve original IDs, text, timestamps, review notes and previous findings. Verification describes a definition match. Never promote a clipboard observation to trusted game data or infer a new rule from a mismatch.

To resume a previously blocked session, rescan the identical item on the same installation, version, account, source and league. Preserve the step history. Do not rebind pending payments or pinned routes.

Re-evaluate on installation changes. Reject stale evaluations, worker results and session steps. Workers obtain installation identity from their creator, never from a result key. Preserve independent approval, provenance and anti-rollback checks for release packages.

See [regression cases](../quality.md#client-compatibility).
