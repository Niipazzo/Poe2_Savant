# ADR 0002: Local persistence, executable portability and migration recovery

## Status

Accepted 2026-12-16

## Context

[ADR 0001](0001-tech-selection.md) requires persistent state to survive replacement of the portable Windows executable. In [Q23](../product/gaps.md), the user answered “All recommended.” This approved Windows local application data, automatic backups before migrations and recovery after failed upgrades.

## Decision

- **M1 (R77)** Store persistent state under `%LOCALAPPDATA%\PoE2Savant` for the current Windows user. Replacing or moving the EXE must preserve compatible preferences, local knowledge, crafting sessions and history, and cached observations.
- **M2 (R78)** Automatically back up existing state before a migration changes it. If the upgrade fails, the user must be able to recover the previous state from that backup.

The storage engine remains open as described in ADR 0001.

## Consequences

Copying the EXE alone to another Windows account or computer does not transfer the player's data. Migration backups require additional local disk space.

Verify [R77 and R78](../product/requirements-platform.md#local-knowledge-caching-and-persistence) separately. On Windows, save a session, replace the EXE and confirm the same user retains preferences, knowledge and session history. For an incompatible upgrade, force a migration failure and verify that the recovered state matches the original.

## Alternatives considered

- Storing data beside the EXE ties access to the executable's location and directory permissions.
- Migrating in place without a backup risks losing the previous state if the upgrade fails.
