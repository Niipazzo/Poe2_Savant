# Crafting Workbench

Open **Workbench** on the overlay to go directly to **Market**. The overlay hides and stays hidden after closing Workbench. Use Alt+1 to show it again or Alt+2 to scan. Use the top switch to open **Overlay**, **Currencies** or **Risk profiles**. Equipment observations always apply to the pinned item on the left. Use **Use latest scan** to change it. The middle column shows the current scan. The session column keeps its own original and confirmed equipment.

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

Only confirm actions you actually performed in a game session. Pasted snapshots are marked separately. Missing intermediate observations can be recorded as a gap with a total cost. No individual outcomes are inferred for that gap. Ignore unrelated scans. A different base, level, source or market requires returning to the original item or starting a separate session. The initial budget stays fixed. A tighter profile can further restrict a future craft.

## Currency rates

The [GGG Currency Exchange](https://www.pathofexile.com/developer/docs/reference#currencyexchange) reports completed hours. Currencies → Load or Refresh from GGG requests the previous completed hour once for all public leagues. Switch saved leagues locally. The list shows two decimal places while calculations retain full precision. The published volume of Ex traded divided by units of the material gives its average Ex price. If the direct pair is inactive, use its Divine pair and that hour's Divine/Ex rate. These historical figures do not represent live offers. Missing rates retain their prior date and attribution. GGG snapshots apply to the named league with a blank patch filter. Manual patch-specific prices stay separate.

The metadata mapping in src/prices.ts covers 53 previous currency names and two Body essences. Names were cross-checked against [RePoE base item data](https://repoe-fork.github.io/poe2/base_items.json). No external item database is bundled. Only the player can request a refresh.

[GGG overlay rules](https://www.pathofexile.com/developer/docs#policy) require a manual press per read. Savant does not poll the clipboard or watch the screen for hover changes.
