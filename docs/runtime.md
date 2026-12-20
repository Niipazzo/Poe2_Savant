# Public runtime

## Evidence and retirement

For valueMarket, supply gross amounts. When units differ, pass the optional sixth argument with scope, units and snapshot. Only trusted conversions can support a price. Compare current sales and As-is estimates before deducting fees. Listings cannot settle a disagreement.

Read `compareRelease().builds.before` and `.after` for sorted eligible IDs. The impact list includes directly edited builds, unchanged dependants and scope-only changes. Inspect each path, blocking IDs and substitutes. An unresolved omission needs investigation. The separate coverageGaps list describes which input kinds were supplied.

Supply the prior release sequence and ID, its game scope, capabilities and previously confirmed IDs in `prior.removed`. The bundled or matching installed parent can supply its scope automatically. A detached comparison with existing builds requires explicit parent game and capabilities. The fifth argument lists newly confirmed omissions. Immediately before approval repeat the comparison with the current inputs and the returned reviewKey as argument six. A mismatch requires a fresh review. The manifest digest remains the separate on-disk release pin.

For variants, use either a full action ID or a shorthand with its grade. For example, `chaos` with `variant: "Perfect"`, `chaos:Perfect` and `action:chaos:Perfect` select the same reviewed record. A retired base leaves independent siblings eligible. A retired required input disables the actions that depend on it.

## Offline patch review

Read the [source fixture](../test/patchEvidence.test.ts) for the full input shapes. Supply the complete active export including class records, prior manifest identity, expected HTTPS source, earliest acceptable UTC date, capabilities and target game scope. Each source record names an existing modifier, action or build by kind and stable ID. A higher revision replaces all earlier edits to that record against the same baseline.

```ts
const session = patchSession(localPatchSource(sourceJson))
try {
  const candidate = await session.refresh(request)
  if (candidate.status === "review") {
    inspect(candidate.review, candidate.coverageGaps, candidate.revisions)
  }
} finally {
  session.close()
}
```

The source URL records provenance. No network request, polling or account access occurs. A maintainer checks reuse rights and accuracy before marking evidence verified. The reader requires private-local permission, exact source and scope, and a checked date between the requested lower bound and today. Identical repetitions collapse. Conflicting revisions, reassigned identities, missing classes and unsupported operations quarantine the input. Coverage gaps identify missing record kinds. They cannot establish completeness within a kind.

Refresh cancels the previous read. Cancel or close discards pending replies even if a substitute reader ignores its abort signal. Close releases the reader once. No reply activates content. Review the returned manifest, body, indirect effects and gaps against the original evidence before following [local approval](release-manifest.md#review-and-approval). Keep the exact returned bytes.

## Running the client

Run npm run verify:client -- ABSOLUTE_TEMP_DIRECTORY to compile a TypeScript consumer outside the source tree, run two independent starts, replay 15 ordinary and 15 extended cases and exercise a catalogue without Ex. Run npm run sdk -- ABSOLUTE_OUTPUT_DIRECTORY to emit the private ESM package. Use Node 24. See tools/example.mjs for the minimal consumer.

Open one client per profile using openClient({root}). The root is a local application data directory. The runtime owns PoE2Savant beneath it. Each Node client isolates startup in a worker. Always await close. Supply replay only for an isolated savant-replay- directory with synthetic Steam manifests. Replay denies live refresh.

Send request({version:1,op:"read"}) and subscribe to state changes. A successful response contains state. An error contains a stable code and safe message. Inspect returns preliminary state and may complete asynchronously. Wait for pending to clear for the current token. Never act on stale replies. Pass the current token on scoped commands, the session ID and revision on step or session commands and a unique UUID for each record. Corrections identify a prior observation and preserve its original receipt.

Use reference, quote, favourite, rates, league and refresh for scoped currency work. Use profile to replace limits with explicitly denominated values. Use record for estimates, listings and realised sales. Inspection returns plans, branch outcomes, routes, recipes, fit and uncertainty. Use step for targets, route pins, confirmations, gaps and corrections. History pages contain up to 25 completed sessions. Check returns local compatibility and review metadata. Approve binds an externally prepared reviewed update to its digest and allows explicit activation or startup activation. The generated Request union defines accepted inputs.

The original request for a sell-now estimate referenced a retired screen. The current equivalent message says an estimate is required. The matrix normalises only this wording. API evidence uses archived semantic fields plus hand-calculated profit, cost, recovery and veto checks.

Treat tokens as opaque. Each runtime uses a random starting offset. Discard local drafts when the item, scope or token changes. History exposes matching sales by equipment fingerprint, league and patch in the active evidence store. These are observations of matching equipment. A match does not establish that the player sold the particular session item.

Use capture with a null command to load local asks. Edit and remove use the returned row ID. The Node runtime cannot enable Windows acquisition. The Studio host owns capture permission, preview and the passive game-copy listener. The compact window can only read state. Select Settings to opt in to passive inspection. Capture requires a separate opt-in each run.

Review metadata covers a staged knowledge-review.json with the current parent and release binding. Supply the matching knowledge-delta.json or knowledge-replacement.json for a data change. A rollback names a stored snapshot. Recheck, inspect the changes, approve the digest and choose Activate approved changes or restart. An ignored build drops out of fit. A nerfed build carries its reviewed factor. The data author supplies viability and source evidence externally.

## Standalone capabilities

The ESM package exports standalone functions. They do not open a profile or require a current inspection. Use the generated declarations for the full input shapes and [the executable examples](../tools/capabilities.mjs) for typical calls.

| Export | Contract |
|---|---|
| convert | Supply explicit IDs, units, clock and scoped snapshot. A fractional fee applies to the result. Inspect trusted and reason before using an amount. |
| compareRelease | Compare a current export with an incoming catalogue and manifest using the prior release identity. Return added, changed, missing, explicitly removed and affected IDs. This read-only preview grants no approval. |
| bindProvider | Bind an owned exchange to a host. Call refresh with the original client token. The host checks scope, ordering and capabilities again. Close the bridge to cancel provider reads. |
| exchange | Bind an owned provider to league, patch, manifest and revision. Only refresh calls the provider. Reads use the latest accepted snapshot. Close aborts the provider signal and releases it once. |
| simulateDetailed | Resolve an action against an exported inventory and equipment scan. Return legal removals, next tier choices, retained indices, price, probability mass and stop reason. |
| localPatchSource and patchSession | Read permitted local JSON on explicit refresh. Return a candidate for [offline patch review](#offline-patch-review), a quarantine reason or cancellation. |
| simulate | Supply an item, reviewed operation, input prices and group weights. Project one container addition, protected removal or roll example. Missing weights and uncertain floors keep probabilities unknown. |
| valueMarket | Supply observations for one item and scope. Gross, net or a trusted host callback can price supported sales. An abstention, missing data or conflict yields no price. Asks remain separate. |
| evaluateBuilds | Supply stage, budget, installed groups, targets and dated demand signals. Alternative groups satisfy the same goal. Viability scales fit. Demand is returned separately. |

Pure calls are synchronous. Invalid inputs throw. Hosts must bind supplied data to the verified release and check the advertised capabilities. Standalone calculators have no access to the player's installed game. The worker runtime enforces its active manifest. Keep callbacks in trusted host code.

For build gating, a reviewed build can declare a profile with stage, budget and unit. Send buildProfile with the current token and a matching profile, or null to clear it. A budget must cover the threshold in the stated unit. Profile selection lasts until activation or restart. The independent evaluateBuilds call takes the budget unit as its final argument. Use fitDetails for scores and missing alternatives. Popularity cannot change a confirmed sale.

A protect effect names a group to keep and precedes remove or reroll. Supply installed groups, container prerequisites, tier levels and sides where relevant. Roll examples require a current value and range for each installed group. Low and high examples are bounds with unknown mass. For tag-dependent replacements use simulateDetailed with the current export, fresh scan text, action ID, selection, prices by currency ID and any confirmed retirement IDs. Start with an empty selection. Use a zero-based removal index from removals and append tier IDs from choices to selection.ids. An incomplete selection returns the original state without charging. A complete action charges all its inputs once. Unknown mass stays null. Keep unknown spending separate from zero.

Reviewed actions can specify sequence.count, sequence.follow and sequence.contract. The follow-up supplies the addition pool in the destination rarity. Each variant has its own record. Withdrawing the referenced action removes dependent sequences. Update any recipe references when changing an action ID. Search marks destructive recovery as risky and stops for a rescan. After a manual action, scan again before planning the next step.

The version 1 client remains available. Read capabilities, manifest and knowledge.revision before requesting work. The Node host can call client.supply(token, snapshot) with validated pairs from an authorised source. Pass null to restore the configured source. A provider for another revision is rejected. No callback crosses IPC. Studio uses its installed adapters. The valuation request accepts gross or net and an explicit fractional fee. Original sale receipts remain unchanged. The setting lasts for this run.

Use approve followed by activate with the approved digest and the latest token. Activation serializes the knowledge change, cancels the previous evaluation and rechecks the inspected text. Recheck the returned knowledge status and exclusions, including when a replacement is quarantined. Capture stops at the transition. A new game release manifest still requires opening a new runtime. Knowledge changes inside that release can activate in place.
