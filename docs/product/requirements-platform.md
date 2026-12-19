# Persistence, AI, overlay and market opportunities

R71–R102 · [Milestones and all requirements](requirements.md)

## Local knowledge, caching and persistence

- **R71 (M1)** Store settings, item knowledge, observations, prices and sessions locally — done when the information survives application restarts (verify: run).
- **R72 (M1)** Support operation without internet access using available knowledge — done when local inspection and supported calculations remain functional offline with freshness warnings (verify: run).
- **R73 (M1)** Refresh market prices only when the player requests it. Keep the last usable prices across restarts and failures. Treat provider intervals as minimum waits between requests — done when startup, inspection, opening Market, expiry, reconnect and cooldown completion cause zero price requests and manual refresh honours provider limits (verify: test).
- **R74 (M1)** Respect rate limits, retry guidance, cache headers and provider restrictions — done when simulated throttling suspends or delays requests appropriately (verify: test).
- **R75 (M1)** Avoid unnecessary external requests — done when fresh cached observations are reused and repeated inspections do not trigger redundant requests (verify: test).
- **R76 (M2)** Support incremental knowledge updates. Savant shall maintain an independently versioned knowledge base. Imported information must retain provenance and applicable reuse permissions. Conflicting definitions require reconciliation before activation. — done when unchanged data is skipped and relevant changes are applied independently (verify: test).
- **R77 (M1)** Preserve compatible local data across executable replacement — done when an application upgrade retains preferences, knowledge and crafting sessions (verify: run).
- **R78 (M2)** Protect existing data during incompatible updates — done when a failed migration leaves a recoverable previous state (verify: test).
- **R79 (M1)** Keep personal observations local by default — done when inspecting items does not automatically transmit personal item text to external AI services or community databases (verify: test).

## Knowledge record metadata

For R76 retain the source and attribution, game patch, last verification date, confidence classification, reuse permissions, validation results and previous revisions for each imported record.

## Knowledge acquisition and AI

- **R80 (M4)** Support importing written guides, permitted transcripts and personal crafting notes — done when supported sources can enter the knowledge review process (verify: run).
- **R81 (M4)** Prioritise transcripts for video analysis — done when available transcript content is analysed without processing full video by default (verify: test).
- **R82 (M4)** Extract crafting strategies, relevant modifiers, build requirements and restrictions — done when imported content produces structured candidate knowledge linked to its source (verify: test).
- **R83 (M4)** Identify incomplete or ambiguous source material — done when missing visual information or contradictory instructions produce a review flag (verify: test).
- **R84 (M4)** Detect duplicate and unchanged source content — done when repeated imports avoid unnecessary AI processing (verify: test).
- **R85 (M4)** Filter irrelevant content before AI processing — done when introductions, advertisements and unrelated sections can be excluded while relevant crafting instructions remain available (verify: test).
- **R86 (M4)** Support scheduled discovery from permitted knowledge sources — done when eligible new or changed material enters the review process automatically (verify: run).
- **R87 (M4)** Validate AI-extracted strategies against crafting rules. Knowledge from approved sources may activate automatically after successful compatibility, completeness and deterministic validation checks. Conflicting, incomplete or unverified knowledge remains quarantined until reviewed. Keep activation history. Allow rollback only to compatible current revisions that respect confirmed removals. — done when unverified or incompatible strategies cannot silently become active recommendations (verify: test).
- **R88 (M1)** Perform ordinary item inspection, calculations and known strategy recommendations without AI calls — done when the complete gameplay workflow consumes zero AI tokens (verify: test).
- **R89 (M4)** Support configurable AI providers, local models, spending limits and per-source token budgets. AI processing is disabled until explicitly configured. The default paid processing allowance is zero. Ordinary gameplay remains independent of AI availability. — done when processing respects configured limits and stops before exceeding authorised expenditure (verify: test).
- **R90 (M4)** Track AI usage and cost — done when the player can inspect consumption by source and processing task (verify: run).
- **R91 (M4)** Select processing complexity according to the task — done when deterministic extraction is preferred and more expensive reasoning is reserved for tasks requiring it (verify: test).
- **R92 (M4)** Support independently generated, versioned knowledge packages — done when validated knowledge can be imported without each player repeating the original AI processing (verify: run).

## Overlay and user experience

- **R93 (M1)** Present a compact default verdict — done when the recommendation, relevant valuation, confidence and next action are immediately understandable (verify: human).
- **R94 (M1)** Support expandable inspection details — done when recognised modifiers, available crafting actions, reasons and relevant uncertainties can be examined (verify: run).
- **R95 (M2)** Present alternative crafting paths and possible outcomes — done when the player can compare strategies, expected costs and stopping conditions (verify: run).
- **R96 (M3)** Present build matches and market evidence — done when the player can inspect supporting comparisons, popularity evidence and data freshness (verify: run).
- **R97 (M1)** Support configurable overlay preferences — done when presentation preferences survive relaunch (verify: run).
- **R98 (M1)** Keep the overlay readable during gameplay — done when representative inspections can be completed without obscuring essential game information or unexpectedly taking focus (verify: human).

## Future market opportunities

- **R99 (M5)** Support saved equipment opportunity searches through permitted providers — done when the player can define desired characteristics and financial thresholds (verify: run).
- **R100 (M5)** Identify potentially underpriced equipment — done when available listings can be compared against estimated resale and crafting opportunities (verify: test).
- **R101 (M5)** Provide timely opportunity notifications where permitted — done when matching observations generate configurable alerts without automated purchases (verify: run).
- **R102 (M5)** Support user-initiated purchase navigation — done when players can independently review and pursue a selected opportunity through permitted trading interfaces (verify: run).
