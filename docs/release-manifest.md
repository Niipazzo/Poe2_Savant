# Local release selection

[Framework v2 phase 2](framework-v2.md) uses [one startup adapter](../src/startupRelease.ts) before importing domain catalogues. Both desktop and headless processes resolve the private profile under %LOCALAPPDATA%\PoE2Savant. Restart to change releases. The renderer and its workers receive the main process selection. They never open activation files.

## Review and approval

A profile with no manifest history uses the bundled release. Only a trusted local maintainer should approve changes. Verify the game build, league, evidence, reuse rights and applicability of the entire starter inventory first. Never import an approval from the data provider. A local checksum records that review and detects byte changes. It cannot authenticate a publisher or protect a compromised profile.

Write release.json as UTF-8 without a BOM. This synthetic example exercises the current engine and has no live approval.

~~~json
{
  "sequence": 1,
  "build": "27491293",
  "version": "1.0.0c",
  "patch": "1.0",
  "league": "Fixture A",
  "capabilities": ["inspection", "market", "crafting", "builds"],
  "knowledge": "3a66998cdd053323faead359a8c637b6897a5c15b11b24acd42ef282e73f1a31",
  "source": "https://example.org/review",
  "checked": "2026-12-17",
  "permission": "private-local",
  "verified": true
}
~~~

After independent review, store the lowercase SHA-256 of the exact file in release-approval.sha256 as ASCII. A changed file requires a higher positive sequence even for a league-only change. The same bytes can restart at the same sequence. Use the actual source and review date. For legacy manifests the engine requires all four capabilities and verifies the compiled starter hash. For independent catalogues set `format` to `catalogue-v1`, put the complete nonempty entity array in knowledge-package.json and set `knowledge` to the lowercase SHA-256 of those exact bytes. Declare a nonempty unique list of required engine capabilities. The reviewed source, date and permission apply to this package. Include explicit classes and actions. No starter records are added. Keep the approved package available across restarts. Reviewed changes to the inventory use the [knowledge review](active-knowledge.md#Local-review) process.

## Activation and history

The detected build, version and patch must match before a custom release commits. The release digest covers the league and capability set. The knowledge transaction rechecks the approval and records the release, snapshot and exclusions together. The effective revision combines the manifest, [rules snapshot](stable-identities.md#Rename-labels) and exclusion history. Display-only reviews retain the previous rules snapshot. For a custom release, copy both league and manifest from knowledge-status.json into every knowledge-review.json. A review or rollback from another release cannot activate. Confirmed removals continue across releases.

Missing approval, changed bytes, an older sequence or an unverified build blocks advice. A detected unsupported installation disables active market reads and refreshes. Offline browsing remains available for the bundled profile without an installed game. Restore the last approved files or review a later sequence and restart. Preserve active-knowledge.sqlite. The bundled profile retains its original unscoped review format. Legacy snapshots belong only to that release.

Reviewed scopes store market observations, discovery evidence and captures under evidence/&lt;revision&gt;. Opening a new scope starts with empty evidence. Historical data and the original session remain in place. A different context cannot stage or reprice that session. Worker inputs must match the release, league and revision. Clients discard superseded replies using the evaluation key and token.

## Evidence

Run npm run test:smoke for the unchanged-executable transition and npm run test:e2e for desktop approval, tampering and client parity. The [transition test](../test/transition.test.ts) hashes the executable, probe and storage worker on each restart. It changes only the league, then the build at the same patch and league. It checks rollback isolation, retired options, market evidence and original recorded costs. The desktop test supplies a simulated installed game through the OS adapter. It restarts the same fixture for a league switch, mismatched build, approved build and tampered bytes. Full packaged expansion evidence is tracked in #98.

For a partial update write only the added or edited complete entities to knowledge-delta.json. Supply the digest in the review field delta in place of replacement or rollback. The parent revision and independent approval still apply. Absent IDs stay unchanged. A full replacement may omit explicitly retired identities. The retirement record remains effective on rollback.
