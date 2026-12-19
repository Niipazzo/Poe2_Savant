# Crafting Workbench

Press Alt+4 or click the hammer on the overlay to go directly to **Market**. The overlay hides and stays hidden after closing Workbench. Use Alt+1 to show it again or your chosen scan shortcut to inspect equipment. In Overlay settings choose Alt+2 or another shortcut. Ctrl+C listens for fresh item copies while the keys are held in PoE2. Use the top switch to open **Overlay**, **Currencies** or **Risk profiles**. Equipment observations always apply to the pinned item on the left. Use **Use latest scan** to change it. The middle column shows the current scan. The session column keeps its own original and confirmed equipment.

## Try it without spending currency

1. Paste the normal boots below and choose **Inspect pasted item**, then **Start session**. The initial investment ceiling is the active profile’s maximum. A missing valuation stays unknown.
2. Replace the text with the magic boots and inspect. Check the actual currency and quantity. Enter 5 Ex as the total for this test and confirm once. Repeating the same scan must add nothing.
3. Choose **Correct cost**, enter 3 and apply. The original amount remains visible and the balance reflects 3 Ex. Try restarting with an unconfirmed change.
4. Choose **Finish session**, record why you stopped and close. A closed run remains archived locally. Starting another run replaces the active view. There is no history browser yet.

Normal boots

```text
Item Class: Boots
Rarity: Normal
Rough Greaves
--------
Item Level: 70
```

Magic boots

```text
Item Class: Boots
Rarity: Magic
Cheetah's Rough Greaves
--------
Item Level: 70
--------
{ Prefix Modifier "Cheetah's" }
30% increased Movement Speed
```

Only confirm actions you actually performed in a game session. Pasted snapshots are marked separately. Missing intermediate observations can be recorded as a gap with a total cost. No individual outcomes are inferred for that gap. Unrelated scans remain separate from the active session. Use **Reset craft** and **Confirm reset** to archive the session with its confirmed costs and discard any unconfirmed change. The latest inspection remains available to start a new session. A different base, level, source or market requires returning to the original item or starting a separate session. The initial budget stays fixed. A tighter profile can further restrict a future craft.

## Currency rates

Scan English exchange items with the chosen equipment shortcut. The overlay displays a saved unit price in Ex below one Divine and in Div from one Divine up. Stack size does not change it. Without a Divine rate, keep the original price unit. Missing or ambiguous matches show no estimate. Equipment and session details stay available in Workbench. No scan refreshes prices.

An optional personal exchange-names.v1.json file in the local Savant profile adds English aliases under a names object keyed by GGG metadata ID. It is read on startup and excluded from packages.

Use **All categories** to browse the 15 exchange groups or **Other / unmapped**. Counts reflect your search, pin group and price filter. **Unpriced** includes missing conversions in the selected display unit. **Stale** includes expired conversion rates. Clear filters returns to the complete local catalogue without refreshing. Expand a row to inspect the metadata ID, name origin and conversion evidence.

Catalogue revision 1 (2026-12-17) uses Savant rules over GGG metadata, with no assumed patch. Derived labels may differ from in-game names. Preserve the full ID for levels and variants. The optional listing view accepts separate asking prices from #48 when available. They do not enter crafting costs.

The [GGG Currency Exchange](https://www.pathofexile.com/developer/docs/reference#currencyexchange) reports completed hours. Currencies → Load or Refresh from GGG requests the previous completed hour once for all public leagues. Switch saved leagues locally. The list shows two decimal places while calculations retain full precision. Expand a row for the observed volumes and candidate rates. Units traded counts each item's own volume across active pairs in the displayed hour, including markets without a supported price. A dash means no volume data. The Ex/Div switch changes the price list and route estimates for this window. It leaves market settings, crafting decisions and original quotes unchanged. Alt+3 or the coin icon opens Currencies with search focused. Search accepts metadata IDs and phrases like **t3 aug**. Expand a row and change **Pin group** to save it under Essentials or Crafting, or unpin it. Pins apply across leagues. All shows both groups before remaining items sorted by volume. Names without a mapped label use the last component of the ID.

Savant compares direct Ex trades with conversions through Divine or Chaos in the same league and hour. Each route divides outgoing units by incoming units on each leg. Savant takes the weighted median, weighting by the square root of the route's smaller capacity in units of the original item. This reduces the influence of a single large market. A single unit on either side flags a thin leg. A difference above 20% between the highest and lowest prices flags a conflict. These are review heuristics. Savant checks alternative rates for a change in verdict or crafting action even below that threshold. Use a manual quote to record independent evidence. These historical figures do not represent live offers. Missing rates retain their prior date and attribution. GGG snapshots apply to the named league with a blank patch filter. Manual patch-specific prices stay separate.

The metadata mapping in src/prices.ts covers 53 previous currency names and two Body essences. Names were cross-checked against [RePoE base item data](https://repoe-fork.github.io/poe2/base_items.json). No external item database is bundled. Only the player can request a refresh.

[GGG overlay rules](https://www.pathofexile.com/developer/docs#policy) require a manual press per read. Savant does not poll the clipboard or watch the screen for hover changes.

## Knowledge (development builds only)

Open Alt+4 → Knowledge for active patch references, counts, revision IDs and recent changes. Check for updates checks the same upstream source as the daily worker. A matching private reference can produce Unchanged on the first check. Framework v1 limits confirmed rollback to compatible current revisions that cannot restore removed content. A repeat check of the same upstream revision preserves that choice. Rescan to evaluate against the selected reference. See [modifier references](mod-pools.md).
