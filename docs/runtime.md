# Public runtime

Run npm run verify:client -- ABSOLUTE_TEMP_DIRECTORY to compile a TypeScript consumer outside the source tree, run two independent starts, replay 15 ordinary and 15 extended cases and exercise a catalogue without Ex. Run npm run sdk -- ABSOLUTE_OUTPUT_DIRECTORY to emit the private ESM package. Use Node 24. See tools/example.mjs for the minimal consumer.

Open one client per profile using openClient({root}). The root is a local application data directory. The runtime owns PoE2Savant beneath it. Each Node client isolates startup in a worker. Always await close. Supply replay only for an isolated savant-replay- directory with synthetic Steam manifests. Replay denies live refresh.

Send request({version:1,op:"read"}) and subscribe to state changes. A successful response contains state. An error contains a stable code and safe message. Inspect returns preliminary state and may complete asynchronously. Wait for pending to clear for the current token. Never act on stale replies. Pass the current token on scoped commands, the session ID and revision on step or session commands and a unique UUID for each record. Corrections identify a prior observation and preserve its original receipt.

Use reference, quote, favourite, rates, league and refresh for scoped currency work. Use profile to replace limits with explicitly denominated values. Use record for estimates, listings and realised sales. Inspection returns plans, branch outcomes, routes, recipes, fit and uncertainty. Use step for targets, route pins, confirmations, gaps and corrections. History pages contain up to 25 completed sessions. Check returns local compatibility and review metadata. Approve binds an externally prepared reviewed update to its digest and applies it on restart. The generated Request union defines accepted inputs.

The original request for a sell-now estimate referenced a retired screen. The current equivalent message says an estimate is required. The matrix normalises only this wording. API evidence uses archived semantic fields plus hand-calculated profit, cost, recovery and veto checks.
