# ADR 0003: SQLite persistence, schema versioning and backup strategy

## Status

Accepted 2026-12-16

## Context

In [Q3](../product/gaps.md), the user answered “All recommended.” This approves embedded SQLite for indexed searches, transactional updates and backups. It settles the storage engine question left open in [ADR 0001](0001-tech-selection.md) and [ADR 0002](0002-local-persistence.md). The location and recovery guarantees in ADR 0002 still apply.

## Decision

- **M1** Store preferences, item knowledge, observations, prices and crafting sessions with their history in SQLite under `%LOCALAPPDATA%\PoE2Savant`. Index item and market lookups. Commit related changes together. Keep personal observations local by default.
- Preserve source and freshness information with cached observations so offline inspections can warn about stale evidence and online refreshes can respect provider restrictions.
- Record the database schema version independently of the executable version and the knowledge release. A compatible executable replacement reuses the database. Leave unsupported schemas untouched.
- **M2** Activate reconciled knowledge updates transactionally with their version, provenance and reuse permissions. A content update alone requires no schema migration.
- Before migrating existing data, automatically create a consistent, recoverable local SQLite backup. If backup creation fails, stop before changing the database. Commit schema changes and their version together. If migration fails, preserve the backup for recovery of the previous state.

## Consequences

The portable Windows build must include SQLite support and keep expensive searches and updates off the UI thread. Backups need enough disk space for the prior state.

Verify [R71–R79](../product/requirements-platform.md#local-knowledge-caching-and-persistence) with the packaged application and controlled failure tests. Check indexed lookups after an offline restart and EXE replacement. Simulate a failed backup and confirm the original is unchanged. Interrupt a migration and compare the recovered schema version, knowledge version and player data with the pre-upgrade state.

## Alternatives considered

- Separate JSON files would require application-managed indexes and coordination across files for atomic updates.
- A database server would add installation and service management to portable Windows delivery.
