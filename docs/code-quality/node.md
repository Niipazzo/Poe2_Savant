# JavaScript / Node pack

Copied from yurops skills/code-quality/references/node.md@1d6c66e on 2026-12-16. Do not edit; project rules go in conventions.md#Project rules.

## Language and modules

- **TypeScript, `strict`**, for anything beyond a one-file script. Plain JS only where the repo already
  is; then JSDoc types and `// @ts-check`.
- Also on in `tsconfig.json`: `noUncheckedIndexedAccess`, `noImplicitOverride`,
  `exactOptionalPropertyTypes` (new repos), `verbatimModuleSyntax`.
- **ES modules** (`"type": "module"`, `import`/`export`); no `require` in new code.
- `const` by default, `let` when reassigned, never `var`. `===` only.
- `unknown` at the boundary, narrowed (a schema or a type guard); `any` only with a comment saying why.
  No non-null `!` to quiet the checker.

## Naming and layout

- `src/` with entry points (`server.ts`, `cli.ts`, route handlers, UI pages) apart from logic modules;
  tests beside the code (`orders.test.ts`) or in `test/` — whichever the repo already does.
- One module per external integration. A monorepo uses npm workspaces (`packages/<name>`).
- Files `kebab-case.ts` (components `PascalCase.tsx` where the framework expects it); variables and
  functions `camelCase`, types, classes and components `PascalCase`, constants `UPPER_SNAKE` only for
  true constants. No `I` prefix on interfaces.
- Tests: `describe('<subject>')` + `it('<does what, when>')`.

## Architecture

- **Thin entry points.** Route handlers and UI event handlers validate (a schema, for example zod, at
  the boundary), call one service, map the result.
- **Dependencies passed in** (constructor or function parameters, a small composition root at
  start-up); no clients or state created as a side effect of importing a module.
- **Typed config** read from `process.env` in one module, validated on start; missing values fail at
  start. Browser code gets only public config — secrets never ship in a bundle.
- **Errors:** throw `Error` subclasses (a domain base class with a stable `code` and category), with
  `{ cause }` to keep the original. Never throw strings or plain objects. One error-handling
  middleware maps them to RFC 9457 problem details. In `catch (err)`, `err` is `unknown`: narrow it.
- **Logging (Node):** a structured logger (pino) created once and passed or child-scoped per module;
  fields as an object (`log.info({ orderId }, 'order paid')`), never template strings with values.
  No `console.log` left in application code.
- **Async:** `async`/`await` over raw promise chains; every promise is awaited, returned or explicitly
  handled (no floating promises). Independent work with `Promise.all` / `Promise.allSettled`.
  Network calls carry an `AbortSignal` with a timeout (`AbortSignal.timeout(ms)`), and functions that
  do I/O accept a `signal` and pass it on.
- **Node specifics:** never block the event loop (`*Sync` fs calls, heavy CPU) in request paths —
  move CPU work to a worker thread; handle `SIGTERM` for a graceful shutdown; use `node:`-prefixed
  built-ins (`node:fs/promises`).

## Tests

Kinds, style and the minimum per change: `testing.md`.

- Vitest (browser and Node). Tag by tag or name: `describe('… @smoke')` / `@e2e`, or separate config
  projects for `smoke` and `e2e`; the unit run excludes them (for example
  `vitest run --project unit`). Follow whichever the repo set up.
- Variants with `it.each`; fakes passed in over `vi.mock` of module internals; restore mocks
  after each test (`restoreMocks: true`).
- HTTP faked at the network layer (MSW); databases with Testcontainers, tagged smoke; UI flows with
  Playwright Test, tagged e2e. Components through what the user sees (Testing Library), not
  implementation details.
- Fake time with `vi.useFakeTimers()`, never real waits.

## Toolchain (new repos)

| Need | Use |
|---|---|
| Node version | current LTS, pinned in `.nvmrc` and `engines.node`; CI uses the same |
| Packages, lockfile | npm (`package-lock.json` committed; `npm ci` in CI) |
| Types | TypeScript `strict`, `tsc --noEmit` as the type check |
| Lint | ESLint flat config (`eslint.config.js`) with `typescript-eslint` type-checked rules, including `no-floating-promises` |
| Format | Prettier (ESLint does not format) |
| Tests | Vitest; Playwright Test for e2e |

Scripts in `package.json` so every agent runs the same commands: `format:check`, `lint`,
`typecheck`, `test` (unit only), `test:smoke`, `test:e2e`, `build`. Before you finish, all green:

```
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

## Do not

- Leave a floating promise, or mix `.then` chains with `await` in one function.
- Use `any`, `@ts-ignore` or `eslint-disable` without a reason on the same line (`@ts-expect-error`
  with a reason when unavoidable).
- Use `var`, `==`, or default exports in new code (named exports only, unless a framework requires a default).
- Build HTML with string concatenation or set `innerHTML` from data — escape, or let the framework do it.
- `eval`, `new Function`, or `child_process.exec` with built strings (`execFile` with an argument list).
- Call `fetch` without a timeout/abort signal.
- Put secrets or private config in code that reaches the browser bundle.
- Install with `npm install` in CI, or commit without the lockfile.
- Commit `node_modules/`, `dist/`, coverage output or `.env` files.
