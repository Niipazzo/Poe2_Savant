# Code quality

Copied from yurops skills/code-quality/SKILL.md@1d6c66e on 2026-12-16. Do not edit; project rules go in conventions.md#Project rules.

## Principles — when to apply, when not to

| Principle | Apply | Don't apply |
|---|---|---|
| **KISS** | Pick the simplest design that meets the acceptance criteria. | Not as an excuse to skip error handling, validation or tests. |
| **DRY** | Extract when the same *knowledge* (rule, formula, mapping) lives in two places. | Two blocks that look alike but change for different reasons stay separate. Rule of three before abstracting. |
| **YAGNI** | Build only what the ticket asks; no speculative options, layers or settings. | Not for cheap seams the ticket already needs (an interface you fake in tests is not speculation). |
| **S**ingle responsibility | One reason to change per class or module; split a service doing two jobs. | Don't split a 30-line unit into five files to satisfy the letter of it. |
| **O**pen/closed | Extend by adding a type or function when variants keep growing (strategies, handlers). | A two-case branch that rarely changes is fine; don't build a plugin system for it. |
| **L**iskov substitution | A subtype or implementation must honour its contract; no "not supported" overrides. | Prefer composition over inheritance and the question rarely arises. |
| **I**nterface segregation | Small interfaces (or protocols, types) shaped by their callers. | Don't create one interface per method; group what callers use together. |
| **D**ependency inversion | Depend on abstractions for I/O and external services; pass them in. | Pure logic, DTOs and value objects need no abstraction. |

## Stack packs

The core says *what*; a pack says *how* in that stack: layout, naming, the error model, logging,
async, the default toolchain and test stack, and a stack do-not list. Load the repo's pack after
this core. A pack never contradicts the core; where it is stricter, it wins.

- JavaScript / TypeScript, Node or browser → `code-quality/node.md`

A stack with no pack (Go, Rust, Java, shell, …) follows this core, the repo's own `conventions.md`
and the language community's standard formatter, linter and test runner. Write the repo's choices
into its conventions as project rules rather than inventing them per change.

Existing repos keep the toolchain and frameworks they already use; a pack's defaults are for new
repos and new projects inside a repo.

## Naming

- Names say what a thing *is* or *does* in the domain; no `Manager`, `Helper`, `Util`, `data2`.
  Abbreviate only what the domain itself abbreviates.
- Follow the stack's casing (its pack); consistency with the surrounding code beats personal taste.
- Tests are named for the behaviour they prove (pattern in the pack).
- Branches carry the work item id (`feature/<id>-<slug>`), commits and PR titles `type(<id>): summary`.

## Architecture

- **Thin entry points.** HTTP handlers, CLI commands, jobs and UI event handlers validate input, call
  one service, map the result. Business rules live in services or plain functions.
- **I/O at the edges.** Pure logic takes values and returns values; database, network, file system,
  clock and randomness sit behind a small abstraction you can fake. Pass dependencies in; no hidden
  globals or module-level singletons holding state.
- **Keep the dependency graph acyclic** — between modules, packages and projects alike.
- **One module per external integration**, so swapping it touches one place.
- **Typed settings** loaded from config and environment in one place, validated on start; **fail
  fast** when something required is missing.
- **Secrets** come from a secret store or the environment via the platform's default credential
  chain — never in code, committed config or the repo.
- **Test-only code** (fakes, test endpoints) never ships in the production build.
- **Errors:** one domain error type (or a small family) with a stable code and a category, mapped in
  one place at the edge (one global handler for HTTP, RFC 9457 problem details); nothing internal —
  messages, stack traces, SQL — reaches the client.
- **Logging:** structured (key/value or message templates), never string-built; one logger per
  module; no secrets or personal data in logs; log an error once, where it is handled.
- **Validate at the boundary** (request, file, message, CLI args) and trust the types inside.

## Tests — the minimum per change

Details and the test kinds: `code-quality/testing.md`; tagging and the default stack: the pack.

- New or changed behaviour → unit tests for it.
- A bug fix → a regression test that fails before the fix and passes after.
- A new endpoint or app entry point → a smoke test (tagged `Smoke`).
- A new user flow → an e2e test (tagged `E2E`) where the repo has e2e tests.
- A pure refactor → existing tests stay green and unchanged.
- Unit tests stay fast and isolated; anything needing a network, database or container is `Smoke`.

## PR hygiene

- One ticket per PR, title `type(<id>): summary`, a small focused diff. Unrelated clean-ups go in
  their own PR.
- Tests ship in the same PR as the change they cover.
- Fix every new warning; a suppression is a last resort, scoped to the line, with a comment saying why.
- Never commit build output, dependencies folders, secrets, local settings or generated files the build
  can recreate. Do commit the lockfile.
- One version per dependency for the whole repo, pinned by the lockfile; a new dependency states its
  reason in the PR.
- Before you finish: format, lint, type check (where the stack has one), build and unit tests are green.

## Do not

- Build log messages by concatenation or interpolation — log structured fields.
- Swallow an error: an empty catch, a catch-all that only logs and carries on, or a default return that
  hides a failure.
- Map every known error to HTTP 400, or put infrastructure failures in the client-facing error codes.
- Return exception messages or stack traces to the client.
- Block on async work, or start async work nobody awaits or observes.
- Ignore cancellation or timeouts on network and I/O calls.
- Let the toolchain drift: the runtime/SDK version is pinned in the repo and CI uses the same one.
- Fake a database with an in-memory imitation for repository tests; use the real engine in a container.
- Use sleeps to wait for something in tests; inject a clock or poll with a timeout.
- Silence a linter, analyzer or type checker, or skip a test, to get green.
