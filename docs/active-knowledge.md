# Reviewed active knowledge

Phase 3 of [Framework v1](framework-v1.md) uses one snapshot for both desktop builds. Activation runs at startup. The development builder can propose its compatible pool until the first local review takes effect. A pinned selection takes precedence over bundled and builder defaults.

## Local review

Only a trusted maintainer should create an approval. Keep the files private under `%LOCALAPPDATA%\PoE2Savant`. Never distribute a pool, the database or its export. A checksum binds bytes to the maintainer's decision. It does not authenticate a publisher or verify a game fact.

1. Create an empty `knowledge-export-request.json` and start Savant. Close it and remove the request. Read `knowledge-status.json` for the current build, patch, parent key, snapshot ID and provenance. `knowledge-export.json` contains the complete local inventory, including retained historical identities.
2. For a replacement, copy the export to `knowledge-replacement.json`. Edit the complete array. Preserve IDs and existing identity fields. Give new facts unique IDs. Currency IDs use provider metadata paths. Tag IDs are `tag:` followed by the tag name. Each `requires` entry references another ID. Tag dependencies also follow base tags, modifier tags, added tags and rule keys automatically. The [schema](../src/knowledge.ts) rejects unsupported fields and weights. Change both projections of a shared modifier together.
3. Review the underlying evidence and local use rights independently. Write `knowledge-review.json` as UTF-8 without a BOM. Replace the placeholders below. Use the actual source URL and review date. For a deletion keep the historical row and add its ID to `remove`. Reasons are `removed` or `deprecated`. Use an empty array when nothing was retired.

```json
{
  "build": "<build>",
  "patch": "<patch>",
  "parent": "<parent>",
  "source": "https://example.org/verified-change",
  "checked": "2026-12-19",
  "permission": "private-local",
  "verified": true,
  "remove": [{ "id": "<existing ID>", "reason": "deprecated" }]
}
```

4. For a replacement add the field `replacement` with the lowercase SHA-256 of the exact replacement file. For rollback use `rollback` with a prior snapshot ID instead. Omit both for exclusions alone. After checking the review, run this PowerShell command in the profile directory.

```powershell
(Get-FileHash -Algorithm SHA256 .\knowledge-review.json).Hash.ToLowerInvariant() | Set-Content -Encoding ascii .\knowledge-approval.json
```

5. Restart Savant and check the new status, parent and snapshot. Archive the review locally. Do not remove `active-knowledge.sqlite`. It holds the immutable snapshots and retirement history. Never use a database restore as a knowledge rollback.

## Failure behavior

The [store](../src/knowledgeStore.ts) rejects unapproved, stale or incompatible reviews. A missing row never confirms deletion. A partial replacement, changed identity, duplicate ID, unknown tag, cycle or dangling reference cannot replace any facts. Independent confirmed exclusions in a valid review still take effect. Rollback must preserve all identities and cannot revive retired facts or their excluded dependents. Removals carry forward across builds while old snapshots remain historical. A changed parent invalidates stale review files.

The [resolver](../src/knowledge.ts) builds the equipment catalogue, modifier pool, currency registry and exclusions together. The snapshot and exclusions determine the context key. Ambiguous names in the legacy pool stay unavailable. The market recomputes routes from raw observations after currency exclusions and withholds cached prices with unknown paths. Manual records and session history remain intact.

The bundled seed and legacy builder remain inputs. Action definitions and recipes still use existing named rules until #79 and #80. Gameplay stays manual. No additional provider requests are required.
