# Reviewed active knowledge

Phase 3 of [Framework v1](framework-v1.md) uses one snapshot for both desktop builds. Activation runs at startup. The development builder can propose its compatible pool until the first local review takes effect. A pinned selection takes precedence over bundled and builder defaults.

See [stable identities](stable-identities.md) for class records, mutable display labels and identity checks.

## Local review

Only a trusted maintainer should create an approval. Keep the files private under `%LOCALAPPDATA%\PoE2Savant`. Never distribute a pool, the database or its export. A checksum binds bytes to the maintainer's decision. It does not authenticate a publisher or verify a game fact.

1. Create an empty `knowledge-export-request.json` and start Savant. Close it and remove the request. Read `knowledge-status.json` for the current build, patch, parent key, snapshot ID and provenance. `knowledge-export.json` contains the complete local inventory, including any retired rows still present in the selected snapshot.
2. For a replacement, copy the export to `knowledge-replacement.json`. Edit the complete array. Preserve IDs and existing identity fields. Give new facts unique IDs. Currency IDs use provider metadata paths. Tag IDs are `tag:` followed by the tag name. Each `requires` entry references another ID. Tag dependencies also follow base tags, modifier tags, added tags and rule keys automatically. The [schema](../src/knowledge.ts) rejects unsupported fields and invalid weights. For a reviewed tier, use an unknown weight or a confirmed weight with a finite nonnegative value. A confirmed zero excludes that tier from random rolls and suggested targets. A positive weight alone does not establish odds. The complete matching action model is still required. Change both projections of a shared modifier together.
3. For a [custom release](release-manifest.md), include the exact additional fields `league` and `manifest` from `knowledge-status.json` in the review. The example below covers the bundled release. Review the underlying evidence and local use rights independently. Write `knowledge-review.json` as UTF-8 without a BOM. Replace the placeholders below. Use the actual source URL and review date. For a confirmed deletion add the ID to `remove`. A full replacement may omit that retired row. Historical snapshots remain intact. For edits to a subset of records use a [reviewed delta](release-manifest.md#activation-and-history). Reasons are `removed` or `deprecated`. Use an empty array when nothing was retired.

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

The bundled seed and legacy builder remain inputs. The crafting action contract is described below. Recipe composition remains under #80. Gameplay stays manual. No additional provider requests are required.

## Crafting actions

Phase 4 adds action records to the same reviewed inventory. The first export from an older selection supplies the existing addition actions and their variants. Keep those IDs when replacing the inventory. To withdraw a single action, retire its ID. To withdraw every action using a currency, retire the currency ID. Existing sessions keep their original observations.

This fictional example uses two units of a new material. Append both objects to an exported inventory in an isolated test profile that contains the boots tag. Never approve the example as a real game fact.

```json
[
  {
    "kind": "currency",
    "id": "fixture:token",
    "name": "Dawn Dust",
    "requires": []
  },
  {
    "kind": "action",
    "id": "action:dawn",
    "name": "Dawn Rite",
    "from": "Normal",
    "requires": [],
    "costs": ["fixture:token", "fixture:token"],
    "conditions": { "level": 1, "categories": ["Boots"], "tags": ["boots"] },
    "effects": [
      { "op": "rarity", "value": "Magic" },
      { "op": "side", "value": "Prefix" },
      { "op": "add", "value": 0 }
    ]
  }
]
```

Each cost is a currency ID. Repeat an ID for multiple units. All tags must match. An empty category list accepts any supported class. The item must satisfy the starting rarity, level, slot, blocking group and restriction checks. An addition preserves existing affixes. A missing price or incomplete weight model remains unknown.

The [operation registry](../src/actionPrograms.ts) compiles ordered effects into data that workers can receive. A rarity upgrade and side restriction are optional. Finish with one addition whose value is the modifier level floor. Alternatively use a single `rescan` effect with a reason for an unverified outcome. It consumes the declared inputs in the simulation and stops without predicting a roll or probability. Unknown operations, impossible transitions and trailing effects reject the replacement.

The [resolver](../src/actionPools.ts) supplies advice, previews, returns and simulated choices. Search follows the capabilities on those choices. A new effect needs a trusted handler and tests. Code is never loaded from knowledge. Specialized essence, removal, mark and reveal mechanics retain their existing handlers.

## Strategies and recipes

The first load of an older inventory adds the reviewed starter strategy and active recipe definitions. Use the same export, review and restart workflow above. The [route schemas](../src/routeData.ts) accept data only. Keep IDs stable when editing titles and labels. Increase the revision when changing a route's meaning so existing pins and session comparisons stop for reassessment.

The starter strategy uses a category, minimum item level and goals. Each goal checks the first numeric value of a matching modifier group. For example, raising the speed minimum from 30 to 31 means a 30% roll no longer qualifies. Rules run in order. The first matching rarity, met and missing goals and optional open side determine the outcome. A progress rule must name an action. The action must also be legal for the actual item. No matching rule or an unavailable action leaves the decision unknown.

Each reviewed recipe has item level and optional movement speed thresholds. The first step matching rarity and optional explicit count supplies alternatives. An action contributes its declared costs, followed by any extra currency IDs. Specialized methods use their complete ordered input list. The corresponding legal technique must exist. Family-specific restrictions and risk checks still apply.

- Use `stopAt` to stop at a rarity and show the recipe's stop instruction.
- Set `recovery.onUnavailable` to `compare` to compare remaining verified alternatives, or `stop` to block the step when any dependency disappears. With no remaining alternatives the step always stops and shows the recovery reason.
- Pin a route in the Workbench session to keep one recipe revision, step and input choice. After a rescan or knowledge change, an unavailable pin stops suggestions until the player unpins it. Protected rolls, an unknown cost or an exhausted budget can still block spending. A match does not establish odds or profit.

New specialized mechanics and recipe families need reviewed code and tests. The editor and additional recipe collections remain outside this phase.

## League builds

Use the local review workflow above. No player builds are bundled. The [schemas](../src/buildKnowledge.ts) and [fictional test records](../test/buildSamples.ts) show how to author a replacement. Never approve fixture data as real game evidence.

1. Give each record a stable ID, name, dependency list, exact gameBuild, patch and league. Supply evidence with an HTTPS source, checked date and verified flag. The source must support the claims, including any optional popularity fraction. Verify the source and local use rights before approving.
2. Describe shared mechanics as interaction records. Set valid to false when an interaction stops working. Affected archetypes and builds drop out together. Use confirmed exclusion for permanent removal.
3. Set up an archetype with its interaction IDs and slots. Each slot specifies a category, required tags, minimum item level and weighted combinations of modifier groups. Optional minimums check the first numeric value. Use distinct groups within each combination. All applicable slot rules contribute.
4. Reference one archetype from each build and list additional interaction IDs. Set viability to active, nerfed or ignored. A nerf requires a factor strictly between zero and one. For example, a factor of 0.25 reduces an eight-point preference to two points. Reapprove and restart to apply changes.

Workbench shows points for complete combinations on the inspected item. A combination missing just one group contributes its weight to that group's target priority if an eligible tier can meet the minimum. Weights add across matching builds. The simulator and Returns use these priorities to order eligible defaults. A group suggestion does not guarantee a particular roll. The usual action and price checks still apply.

An explicit goal takes precedence. The simulator keeps manual choices for the open session and recomputes inherited defaults when knowledge changes. Saved session targets remain independent of build records. The existing generic comparison defaults still apply without build evidence. Popularity is displayed separately. Fit and popularity supply no price, probability, asking-price observation or realised sale.

## Framework v4 contracts

An action effect declares an operation, its value and optionally a positive integer version. Omission always means version 1. Changing the default to a newer handler would silently reinterpret approved packages. The trusted registry resolves higher versions explicitly and rejects an unknown operation, version or input before activation.

- A class can opt into any subset of `essence@1`, `omen@1`, `removal@1`, `quality@1`, `mark@1` and `reveal@1` through its techniques array. No implicit grants apply to independent classes. The original seed supplies these families through class records. These capabilities use the existing reviewed equipment vocabulary and handlers. Keep the stable input identities and change labels for display renames.
- A state may define containers. Each has a unique id, a positive limit up to 12, disjoint modifier groups and an optional requires field naming a parent container. At least one parent roll must exist before a child can hold a roll. The copied modifier retains its Prefix or Suffix syntax. Its group determines the capacity consumed. The class still uses the equipment parser.
- The ceiling operation limits modifier level before weighting. Use a positive integer before an addition or forced roll. The compiler rejects duplicate ceilings, a floor above the ceiling, destructive changes and unknown outcomes in this combination.
- A reviewed action's coverage may name one conditional follow-up. For example, `"follow": {"tier":"Shade","action":"action:recover"}` permits a second action only on Shade. Both actions need complete coverage and independently supported outcome values. Missing evidence, cyclic dependencies or a longer chain cannot justify profit. The [replay](../tools/transition.cjs) provides a complete fixture.
