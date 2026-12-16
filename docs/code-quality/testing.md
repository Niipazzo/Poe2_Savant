# Testing

Copied from yurops skills/code-quality/references/testing.md@1d6c66e on 2026-12-16. Do not edit; project rules go in conventions.md#Project rules.

## The three kinds

| Kind | What belongs | Tag | Runs before you finish |
|---|---|---|---|
| **Unit** | One class, module or function in isolation. No network, file system, database, clock or container: fake them. Milliseconds each. | none (untagged = unit) | yes |
| **Smoke** | The real app booted in process (or a local server) hitting key endpoints; repository and database tests against a real engine (Testcontainers). Proves wiring, configuration and queries. | `Smoke` | no |
| **E2E** | A user flow driven through the UI or a deployed environment (Playwright). | `E2E` | no |

A test that is slow, or needs Docker, a network or a real database, is **not** a unit test — tag it
`Smoke`, even if it covers one function. The unit set runs on every finish (the .NET Stop hook runs it
for you), so keep it fast.

## Style

- Name a test for the behaviour it proves, in the pack's pattern.
- Arrange / Act / Assert, one behaviour per test, one reason to fail.
- Variants of the same behaviour → data-driven (parameterised) tests, not copy-pasted ones.
- Build the subject and its fakes in the test or a small helper; avoid deep base-class hierarchies and
  shared mutable fixtures.
- Assert on outcomes (return values, state, published messages). Verify a call on a fake only when
  the call *is* the behaviour (sending an email, writing to a queue).
- Tests run in parallel and in any order. A test that cannot (shared container, global state) is
  marked as such by the framework's mechanism, never made to depend on ordering.
- No sleeps to wait for something; inject a clock or poll with a timeout.
- Test data from builders or fakers; no real personal data, no production dumps.

## Minimum per change

- New or changed behaviour → unit tests for it.
- A bug fix → a regression test that fails before the fix and passes after.
- A new endpoint or app entry point → a smoke test.
- A new user flow → an e2e test where the repo already has e2e tests.
- A pure refactor → existing tests stay green and unchanged.
- No coverage percentage here; coverage gates belong to CI.
