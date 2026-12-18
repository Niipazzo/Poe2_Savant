# Product brief

See the [session handoff](../continuity.md) for recent decisions, open work and working preferences.

## Vision

PoE2 Savant is a Windows desktop companion that helps Path of Exile 2 players recognise valuable equipment, discover profitable crafting opportunities and make informed crafting decisions.

Its primary capability is understanding crafting mechanics, evaluating alternative strategies and recommending the most economically beneficial next action.

Savant continuously improves its local knowledge through item observations, permitted market information, build research, community crafting techniques and validated knowledge updates.

A successful product allows a player to inspect an unfamiliar item and understand its crafting potential, financial value, associated risks and recommended next action within seconds.

## Users

- **Loot-focused players** — Quickly determine which equipment deserves attention.
- **Beginner crafters** — Receive understandable, step-by-step crafting guidance.
- **Experienced crafters** — Compare advanced strategies, probabilities and expected returns.
- **Profit-focused traders** — Identify valuable equipment, crafting bases and emerging market opportunities.
- **Knowledge contributors** — Import and maintain crafting strategies, build information and game mechanics.

## Main flows

1. **Inspect equipment** — Hover an item, press the configured hotkey, receive a verdict and optionally expand its supporting analysis.
2. **Craft an item** — Select a recommended strategy, perform a craft manually, reinspect the item and repeat until Savant recommends stopping.
3. **Explore crafting possibilities** — Examine eligible modifiers, blocked outcomes, alternative techniques and financial projections.
4. **Discover missing knowledge** — Inspect an unfamiliar modifier, automatically record its properties and progressively enrich its definition.
5. **Research the market** — Examine comparable equipment, build demand, historical observations and currency prices.
6. **Expand knowledge** — Import guides, transcripts and build exports or obtain permitted knowledge updates, then validate extracted information.
7. **Discover opportunities** — In a later release, receive alerts for potentially underpriced equipment and evaluate its resale or crafting potential.

## What it is

PoE2 Savant helps players decide what to do with hovered equipment. The Windows overlay compares an immediate sale with the expected return from crafting.

## Who it is for

Players sorting loot and crafters deciding whether another attempt justifies its cost and risk.

## Core features

- [Desktop application and item inspection](requirements-crafting.md#desktop-application-and-item-inspection)
- [Item and modifier knowledge](requirements-crafting.md#item-and-modifier-knowledge)
- [Automatic modifier discovery](requirements-crafting.md#automatic-modifier-discovery)
- [Crafting mechanics and simulation](requirements-crafting.md#crafting-mechanics-and-simulation)
- [Crafting strategy intelligence](requirements-crafting.md#crafting-strategy-intelligence)
- [Build and demand intelligence](requirements-market.md#build-and-demand-intelligence)
- [Market intelligence and valuation](requirements-market.md#market-intelligence-and-valuation)
- [Recommendation and financial intelligence](requirements-market.md#recommendation-and-financial-intelligence)
- [Interactive crafting sessions](requirements-market.md#interactive-crafting-sessions)
- [Local knowledge, caching and persistence](requirements-platform.md#local-knowledge-caching-and-persistence)
- [Knowledge acquisition and AI](requirements-platform.md#knowledge-acquisition-and-ai)
- [Overlay and user experience](requirements-platform.md#overlay-and-user-experience)
- [Future market opportunities](requirements-platform.md#future-market-opportunities)

### Phase-one overview

- Inspect normal, magic and rare equipment, including bases, with a configurable hotkey.
- Combine comparable listings and modifier valuations. Explain the price range, evidence, uncertainty and data age.
- Compare crafting paths against selling now, including failed outcomes, budget and loss risk.
- Track spending across manual crafts and reassess after each inspection. Resume sessions after restart.
- Keep saved prices by league across restarts. Refresh only on explicit request, respect provider cooldowns and flag stale data while keeping offline calculations available.

## Non-goals

- Automated crafting or gameplay inputs beyond permitted inspection interactions.
- Automated purchases and automated trading.
- Continuous background clipboard or screen inspection.
- Access to undocumented or prohibited data interfaces.
- Guaranteed profits, exact sale prices or unsupported probability claims.
- Mandatory cloud accounts, subscriptions or AI services for ordinary gameplay.
- Unique, corrupted and non-equipment item valuation during the initial equipment scope.
- Cross-platform distribution during the initial release.
- Automatic publication of locally discovered information.
- Unrestricted copying or redistribution of third-party guides, datasets or code.

### Phase-one exclusions

- Phase one excludes uniques, corrupted equipment, non-equipment, live search and purchasing workflows.
- No automated game actions, trading, API restriction bypasses or guaranteed prices.
- Cloud sync, automatic updates and other operating systems are outside phase one.
