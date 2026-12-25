# Domain rules and terms

- **Base** — The underlying equipment type before its individual rolled modifiers are considered.
- **Modifier pool** — The set of modifiers eligible for a particular crafting action and item state.
- **Modifier group** — A classification used to determine compatible and conflicting modifiers.
- **Observed modifier** — A modifier encountered during inspection whose existence has been recorded.
- **Verified modifier** — A modifier definition supported by sufficient trusted evidence.
- **Observed range** — The minimum and maximum values encountered in collected observations.
- **Confirmed range** — An established roll range for a particular modifier tier. A matching advanced game scan may supply explicit endpoints under [local reconciliation](adr/0015-client-compatibility.md#local-modifier-reconciliation). Sample extrema alone cannot establish those endpoints.
- **Strategy** — A sequence of crafting actions with prerequisites, alternative outcomes and stopping conditions.
- **Opportunity cost** — The estimated value forgone by crafting an item that could otherwise be sold immediately.
- **Expected additional profit** — Probability-weighted resulting value minus expected crafting expenditure and immediate sale value.
- **ROI** — Expected additional profit divided by expected additional crafting expenditure, expressed as a percentage. Zero-cost actions have no percentage ROI.
- **Loss probability** — Probability that resulting value after additional expenditure falls below immediate sale value.
- **Success probability** — Probability of satisfying the strategy's explicitly defined target.
- **Confidence** — Reliability of the underlying evidence, independent of crafting success probability.
- **Sell** — Immediate sale satisfies the configured trade threshold and is economically preferable.
- **Craft** — An eligible strategy satisfies configured financial and risk constraints.
- **Vendor** — Reliable evidence establishes that neither trading nor crafting satisfies configured requirements.
- **Manual Review** — Available evidence cannot support a reliable recommendation.
- **Build demand** — Evidence of interest in equipment from relevant player archetypes. Popularity alone cannot determine price.
- **Knowledge status** — Observed, estimated, verified, disputed or obsolete.
- **Stale information** — Information outside the applicable freshness period or affected by relevant game changes.
- **Session expenditure** — Confirmed historical crafting costs. Future decisions evaluate additional expenditure independently while respecting the remaining overall budget.

## Material uncertainty

Material uncertainty exists when plausible alternative valuations or outcomes change the recommended verdict. Comparable equipment must share relevant characteristics. Stale or conflicting observations reduce confidence. Material uncertainty requires Manual Review.
