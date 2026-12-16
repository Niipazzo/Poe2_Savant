# Product decision queue

## Technical leanings

- [x] Q1 (seed, 2026-12-16) Windows desktop application using the accepted Electron, React and TypeScript stack. See docs/adr/0001-tech-selection.md#Decision — recorded 2026-12-16
- [x] Q2 (seed, 2026-12-16) Single portable executable with persistent data stored independently of the executable. See docs/adr/0002-local-persistence.md#Decision — recorded 2026-12-16
- [x] Q3 (seed, 2026-12-16) SQLite as the preferred local persistence technology. "All recommended." SQLite persistence, schema versioning and backup strategy — recorded 2026-12-16
  - [x] owner: architect adr "SQLite persistence, schema versioning and backup strategy" → docs/adr/0003-sqlite.md
- [x] Q4 (seed, 2026-12-16) Local-first inspection, recommendation and simulation. See docs/product/requirements-platform.md R72 and R88 — recorded 2026-12-16
- [x] Q5 (seed, 2026-12-16) Independent crafting mechanics, strategy, market valuation and knowledge acquisition responsibilities. "All recommended." Modular application architecture and component boundaries — recorded 2026-12-16
  - [x] owner: architect adr "Modular application architecture and component boundaries" → docs/adr/0004-modules.md
- [x] Q6 (seed, 2026-12-16) Background computation for expensive simulations. See docs/adr/0001-tech-selection.md#Consequences — recorded 2026-12-16
- [x] Q7 (seed, 2026-12-16) Configurable keyboard input and desktop overlay. See docs/product/requirements-crafting.md#R2 — recorded 2026-12-16
- [x] Q8 (seed, 2026-12-16) Permitted external data providers with incremental updates and caching. See docs/product/requirements-platform.md#R74 — recorded 2026-12-16
- [x] Q9 (seed, 2026-12-16) Separate knowledge acquisition capability supporting optional AI processing. "All recommended." Independent knowledge builder and optional personal imports — recorded 2026-12-16
  - [x] owner: architect adr "Independent knowledge builder and optional personal imports" → docs/adr/0005-knowledge-builder.md
- [x] Q10 (seed, 2026-12-16) Local storage of personal preferences, crafting sessions and discoveries by default. See docs/adr/0002-local-persistence.md#Decision — recorded 2026-12-16
- [x] Q11 (seed, 2026-12-16) Versioned knowledge packages with compatibility validation. See docs/product/requirements-platform.md R87 and R92 and docs/product/requirements-crafting.md R13 and R22 — recorded 2026-12-16
- [x] Q12 (seed, 2026-12-16) GitHub Issues and automated development using the existing project profile. See .yurops/project.yml — recorded 2026-12-16

Additional architectural and dependency choices remain subject to technical validation.

## Open questions

- [x] Q13 (seed, 2026-12-16) Which permitted provider can supply sufficiently comprehensive rare equipment market observations? "All recommended." Market providers shall be independently replaceable. Missing external coverage shall permit local observations, user-supplied comparisons and qualified estimates. Insufficient evidence shall trigger Manual Review. — recorded 2026-12-16
  - [x] owner: product-owner edit "requirements-market.md#R55" → docs/product/requirements-market.md#R55
- [x] Q14 (seed, 2026-12-16) Which crafting datasets and community knowledge sources permit the required reuse and redistribution? "All recommended." Savant shall maintain an independently versioned knowledge base. Imported information must retain provenance and applicable reuse permissions. Conflicting definitions require reconciliation before activation. — recorded 2026-12-16
  - [x] owner: product-owner edit "requirements-platform.md#R76" → docs/product/requirements-platform.md#R76
- [x] Q15 (seed, 2026-12-16) What mechanism-specific validation evidence establishes complete crafting coverage for the supported patch? "All recommended." Validated coverage requires verified prerequisites, successful and unsuccessful outcome tests, applicable interaction tests and independent reference examples. Estimated probabilities retain their evidence classification. — recorded 2026-12-16
  - [x] owner: product-owner edit "requirements-crafting.md#R32" → docs/product/requirements-crafting.md#R32
- [x] Q16 (seed, 2026-12-16) Which permitted sources provide representative build popularity and equipment demand information? "All recommended." Build intelligence shall combine permitted popularity observations, curated archetypes, structured imports and validated guide information. Each signal retains its source, age and confidence. Build popularity and equipment adoption remain distinct from demonstrated market value. — recorded 2026-12-16
  - [x] owner: product-owner edit "requirements-market.md#R42" → docs/product/requirements-market.md#R42
- [x] Q17 (seed, 2026-12-16) What minimum valuation accuracy, confidence thresholds and performance targets should be established after baseline measurements? "All recommended." Savant shall present available local information immediately and perform expensive analysis asynchronously. Preliminary results must be visibly distinguished from completed recommendations. Performance targets shall be benchmarked against a documented reference environment. — recorded 2026-12-16
  - [x] owner: scribe update "quality.md#Responsive analysis" → docs/quality.md#Responsive analysis
- [x] Q18 (seed, 2026-12-16) What default financial thresholds should be selected after testing representative league economies? "All recommended." Balanced is the initial profile. All thresholds are individually configurable. Economy-adjusted suggestions require sufficient market evidence and must never silently override player preferences. — recorded 2026-12-16
  - [x] owner: product-owner edit "requirements-market.md#R58" → docs/product/requirements-market.md#R58
- [x] Q19 (seed, 2026-12-16) What AI provider and spending defaults should be enabled for optional knowledge acquisition? "All recommended." AI processing is disabled until explicitly configured. The default paid processing allowance is zero. Ordinary gameplay remains independent of AI availability. — recorded 2026-12-16
  - [x] owner: product-owner edit "requirements-platform.md#R89" → docs/product/requirements-platform.md#R89

## Hardening review

- [x] Q20 (harden, 2026-12-16) Which equipment and validated recipe must demonstrate the first complete crafting session? requirements-crafting.md R3, R24 and R33 leave the playable example unspecified. "All recommended." The first end-to-end reference scenario shall use boots with a validated crafting strategy, including at least one successful outcome, one unsuccessful outcome and a stop condition. — recorded 2026-12-16
  - [x] owner: product-owner edit "requirements-crafting.md#R24" → docs/product/requirements-crafting.md#R24
- [x] Q21 (harden, 2026-12-16) How should M1 enforce profit and loss limits before M2 simulation exists? requirements-market.md R48, R56–R63 need a minimum evidence rule and verdict precedence. "All recommended." M1 shall evaluate supported strategies using validated outcome probabilities, supplied valuations and known costs. Material missing evidence shall produce Manual Review. Financial limits remain binding. — recorded 2026-12-16
  - [x] owner: product-owner edit "requirements-market.md#R56" → docs/product/requirements-market.md#R56
- [x] Q22 (harden, 2026-12-16) How should identical item text be counted without a stable identity? requirements-crafting.md R16 and requirements-market.md R68 cannot distinguish a rescan from an identical second item by text alone. "All recommended." Equivalent item observations shall be deduplicated conservatively. Players may explicitly identify a distinct item. Uncertain identity shall not inflate evidence counts. — recorded 2026-12-16
  - [x] owner: product-owner edit "requirements-crafting.md#R16" → docs/product/requirements-crafting.md#R16
- [x] Q23 (harden, 2026-12-16) Which state survives a failed upgrade and where is it stored? ADR 0001 leaves persistence provisional (Q3). requirements-platform.md R77 precedes migration protection in R78. "All recommended." Windows local application data — Portable executable with persistent data under `%LOCALAPPDATA%\PoE2Savant`, automatic backups before migrations and recovery after failed upgrades. — recorded 2026-12-16
  - [x] owner: architect adr "Local persistence, executable portability and migration recovery" → docs/adr/0002-local-persistence.md
- [x] Q24 (harden, 2026-12-16) How should domain.md define material uncertainty, stale evidence and comparable equipment for R50–R54 and R62, including conflicting observations? "All recommended." Material uncertainty exists when plausible alternative valuations or outcomes change the recommended verdict. Comparable equipment must share relevant characteristics. Stale or conflicting observations reduce confidence. Material uncertainty requires Manual Review. — recorded 2026-12-16
  - [x] owner: scribe update "domain.md#Material uncertainty" → docs/domain.md#Material uncertainty
- [x] Q25 (harden, 2026-12-16) How should imported build knowledge and strategy updates be reviewed and activated? brief.md flow 6 and requirements-platform.md R80–R92 leave the reviewer and activation criteria unspecified. "All recommended." Knowledge from approved sources may activate automatically after successful compatibility, completeness and deterministic validation checks. Conflicting, incomplete or unverified knowledge remains quarantined until reviewed. Activation history and rollback must be available. — recorded 2026-12-16
  - [x] owner: product-owner edit "requirements-platform.md#R87" → docs/product/requirements-platform.md#R87
