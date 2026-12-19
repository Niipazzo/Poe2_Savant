# Builds, markets, recommendations and crafting sessions

R40–R70 · [Milestones and all requirements](requirements.md)

## Build and demand intelligence

- **R40 (M3)** Maintain a catalogue of build archetypes, ascendancies, equipment preferences and required modifiers — done when an imported or curated build exposes its equipment requirements (verify: test).
- **R41 (M3)** Support structured build imports — done when supported exports provide equipment and modifier information without requiring AI interpretation (verify: test).
- **R42 (M3)** Track popular builds using permitted information sources. Build intelligence shall combine permitted popularity observations, curated archetypes, structured imports and validated guide information. Each signal retains its source, age and confidence. Build popularity and equipment adoption remain distinct from demonstrated market value. — done when popularity observations include their source, measurement period and confidence (verify: test).
- **R43 (M3)** Identify equipment suitable for multiple builds — done when relevant build matches and matching modifiers are displayed (verify: test).
- **R44 (M3)** Recognise desirable modifier combinations, breakpoints and equipment progression stages — done when verified build requirements distinguish budget, progression and endgame equipment (verify: test).
- **R45 (M3)** Track demand changes over time — done when comparable historical observations reveal increases and decreases in build interest (verify: test).
- **R46 (M3)** Incorporate build demand into crafting target selection — done when relevant demand influences strategy ranking without independently establishing a market price (verify: test).

## Market intelligence and valuation

- **R47 (M1)** Maintain local currency and crafting material observations — done when supported costs can be entered or imported and converted into the preferred currency (verify: test).
- **R48 (M1)** Support player-supplied equipment valuations and comparable observations — done when provided evidence can support an initial economic evaluation (verify: run).
- **R49 (M3)** Combine comparable equipment observations with modifier-based valuation — done when both sources contribute to an explainable valuation where available (verify: test).
- **R50 (M3)** Compare equipment by relevant properties, modifier combinations, base, item level and crafting state — done when materially unsuitable comparisons are excluded or downgraded (verify: test).
- **R51 (M3)** Present quick-sale, fair-market and optimistic estimates where supported — done when each estimate includes its currency, confidence and supporting evidence (verify: run).
- **R52 (M3)** Account for anomalous prices, repeated sellers, sparse observations and stale information — done when representative distorted markets produce appropriately qualified estimates (verify: test).
- **R53 (M3)** Distinguish asking prices from confirmed transactions — done when the two observation types remain independently identifiable throughout valuation (verify: test).
- **R54 (M3)** Retain historical market observations — done when historical and current values can be compared without mixing incompatible leagues or patches (verify: test).
- **R55 (M3)** Support permitted external pricing providers independently. Market providers shall be independently replaceable. Missing external coverage shall permit local observations, user-supplied comparisons and qualified estimates. Insufficient evidence shall trigger Manual Review. — done when an unavailable provider does not prevent analysis using remaining valid information (verify: test).

## Recommendation and financial intelligence

- **R56 (M1)** Produce one primary verdict per supported evaluation. M1 shall evaluate supported strategies using validated outcome probabilities, supplied valuations and known costs. Material missing evidence shall produce Manual Review. Financial limits remain binding. — done when Sell, Craft, Vendor or Manual Review is displayed with a reason (verify: test).
- **R57 (M1)** Support minimum trade value, maximum investment, minimum expected profit, minimum ROI, maximum loss probability and preferred currency — done when changes affect applicable recommendations (verify: test).
- **R58 (M1)** Support conservative, balanced and aggressive profiles with individual overrides. Balanced is the initial profile. All thresholds are individually configurable. Economy-adjusted suggestions require sufficient market evidence and must never silently override player preferences. — done when preferences persist and explicit overrides take precedence (verify: test).
- **R59 (M1)** Include immediate sale value as an opportunity cost — done when crafting profitability reflects the value forgone by retaining the item (verify: test).
- **R60 (M2)** Calculate expected resulting value, expenditure, additional profit, ROI, success probability and loss probability — done when results match independently calculated financial examples (verify: test).
- **R61 (M2)** Rank eligible strategies according to personal financial preferences — done when changes to budget or risk limits produce corresponding ranking changes (verify: test).
- **R62 (M1)** Protect potentially valuable equipment from unjustified Vendor recommendations — done when material uncertainty results in Manual Review (verify: test).
- **R63 (M2)** Recommend stopping when continued crafting no longer satisfies financial requirements — done when an existing viable sale is preferred over an economically inferior continuation (verify: test).

## Provisional financial presets

R58 starts in Balanced. The table assumes Exalted Orbs (Ex) are supported. For [Application v1](../application-v1.md), use a verified active default or ask for a currency choice when Ex is absent. Convert monetary thresholds only with trusted scoped evidence or require explicit replacements. Preserve original units on historical records and respect explicit preferences. Validate these starting values against representative league economies.

| Threshold | Conservative | Balanced | Aggressive |
|---|---:|---:|---:|
| Minimum trade value | 20 Ex | 20 Ex | 20 Ex |
| Maximum investment | 50 Ex | 150 Ex | 500 Ex |
| Minimum expected profit | 20 Ex | 30 Ex | 50 Ex |
| Minimum ROI | 75% | 50% | 30% |
| Maximum loss probability | 15% | 30% | 50% |

## Interactive crafting sessions

- **R64 (M1)** Start a crafting session with the original item and valuation — done when the starting state can be reviewed during the session (verify: run).
- **R65 (M1)** Record crafting expenditure with correction support — done when confirmed costs determine total expenditure and remaining budget (verify: run).
- **R66 (M1)** Reassess the item following manual crafting and reinspection — done when the new item state updates available guidance (verify: run).
- **R67 (M1)** Preserve sessions between launches — done when an interrupted session can be resumed with its previous state (verify: run).
- **R68 (M1)** Handle uncertain item identity and unrecorded intermediate actions — done when ambiguous changes require reconciliation before overwriting session information (verify: run).
- **R69 (M2)** Maintain completed crafting history — done when the player can review expenditure, actions, outcomes, estimated results and recorded sale proceeds (verify: run).
- **R70 (M3)** Compare projected and realised results — done when confirmed outcomes can be used to evaluate past recommendation accuracy (verify: test).
