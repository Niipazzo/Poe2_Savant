# Desktop overlay

For [Application v1](application-v1.md), preserve this visual direction and review the inspection, dismissal and recovery flows before building full screens. Treat existing layouts as references. Show preliminary results distinctly. A Craft verdict must explain the next action and rescan condition even without a recipe. Follow [ADR 0010](adr/0010-application-v1.md).

## Look and feel

A compact, dark desktop overlay with strong typography, restrained game-inspired styling and clearly distinguishable verdicts.

Verdicts use text and icons alongside colour.

| Verdict | Presentation |
|---|---|
| Sell | Green |
| Craft | Gold |
| Vendor | Red |
| Manual Review | Amber or blue with a review icon |

The primary view prioritises the verdict, recommended next action, relevant financial values and confidence.

Expanded views provide crafting strategy comparisons, modifier pools, item observations, build demand, market evidence and session history.

Unknown modifier discoveries appear as unobtrusive notifications. Detailed review happens outside the normal inspection flow.

The desktop application provides dedicated settings, knowledge management, market history and crafting session views.

In Sessions, search Used currency by name or partial words. Display active currencies alphabetically and save the selected identity. Use Add currency to record all items consumed together with separate quantities and one total. When a hidden desecrated modifier becomes visible, confirm the reveal separately and select Omen of Abyssal Echoes only if consumed. Confirm only a payment the player made. Estimate the total from the selected currency and quantity using the session’s exchange rates. Allow manual overrides and leave unknown costs blank. Show which step added each surviving modifier and list changes per step. Recording a payment does not approve crafting advice.

Reserve space for the vertical scrollbar in every settings view, even when the content fits. Shared controls must keep the same position and width when switching views or expanding a section. Show the scrollbar only when needed.

## Inspection

A configurable hotkey evaluates the hovered item. Show the verdict, price range, confidence, data age and next action. Allow dismissal without disrupting gameplay. Keep settings available from the tray.

## Verdicts

| Verdict | When to show it |
|---|---|
| Sell | Immediate sale meets the trade threshold and is preferable. |
| Craft | A strategy meets spending, profit, ROI and risk limits after accounting for a sale now. |
| Vendor | Reliable evidence rules out both trading and crafting under the configured limits. |
| Manual Review | Evidence cannot support a reliable recommendation. Explain what is missing. |

## Details

Expand to compare paths, outcomes, modifier values and listings. Label stale data and distinguish asking prices from completed sales. Show session spend and remaining budget. Require confirmation for ambiguous item identity.

## Crafting Workbench

Use the right-aligned section switch for Overview, Item prices and Session. Preserve unfinished price drafts and pending craft reviews across switches. Mark Session when a change awaits review.

Overview starts in Summary. Show the item, rolled values, affix tiers, verdict and up to three options with prices and immediate risks. Keep the full method list, ranges, simulation, modifier pool and diagnostics in Details. New information belongs in Details unless it changes the immediate decision.

## Price display

Choose Ex / Div or Chaos / Div in Overlay settings. Use PriceDisplay for user-facing amounts. Switch at one Divine using the unrounded amount and local league rates. Retain the source amount when the required rate is missing. Keep financial comparisons in Ex, and keep explicit input units, exchange ratios and diagnostic data identifiable. The currency list defaults to Auto and allows temporary single-unit comparisons.

The first GGG exchange request is manual. Once a GGG feed is saved, refresh it in the background when due, including after restart. Manual and automatic refresh share one request and the same persisted cooldown. Wait at least one hour after success and five minutes after failure. Honor longer Retry-After instructions. Scans only read local data. Show stale prices first, followed by age (≈12.5 C · 5h ago).

## Application v1 interaction review

The player needs to inspect immediately, return focus to the game and understand a blocked decision. Keep the compact non-focusing overlay for hotkey use. A focusable workspace offers manual paste, full reasons, limits and release diagnostics. Keep specialist session and market controls reachable without forcing a player to fill out a form before inspection.

Preserve charcoal surfaces, warm gold accents, a serif display face and Segoe UI body text. Pair each verdict with an icon and label. Use blue for review, green for sale, red for Vendor and gold for Craft. Reserve the strongest contrast for the current action. Long item names wrap, focus remains visible and the two-column view stacks on narrow displays. Exercise these states with synthetic data during desktop verification.

## Quick scans and conversion

Alt+1 shows Savant. Tap and release Alt+2 while hovering the item. The overlay shows “Reading item…” and then the result. If the game cannot be verified in the foreground, show a focus warning. Settings keeps the latest Alt+2 status for this run without retaining clipboard contents. Savant waits for both keys to lift before requesting one Ctrl+C copy in the foreground game. This replaces the clipboard. Holding the shortcut for about 1.5 seconds cancels the request. A click-through notice lasts two seconds before fading. When an equipment scan succeeds without a usable valuation or verified build, show “Item scanned · No suggestion”. This confirms recognition, not permanent storage. Settings controls the Alt+2 display order for currency quotes and equipment estimates. The default is EX → C → D. Choose the highest configured currency for which the converted amount is at least one, falling back to the lowest available denomination for smaller amounts. Compare before rounding. Disable the middle and high choices to use a fixed denomination. Display choices never change stored prices or craft decisions.

Currency scans show a per-unit price and preserve the equipment view. If the normal quote is untrusted, Alt+2 can show an indicative public exchange rate under 24 hours old. Prefer a direct pair, suppress conflicting indirect rates and mark historical prices with their age. This does not authorize crafting costs. Alt+2 stores supported ring and amulet copies with explicit modifiers locally as unverified, deduplicated observations scoped to league and build. A scan alone establishes neither sale value nor crafting odds. Only a short single-input craft can show a direct instruction. Open the app for complex advice. Alt+3 opens Market.

Enable Alt+5 in Capture each time Savant starts. Press it while the English Search Results heading and listings are visible in the foreground game. Capture reports progress and the result without taking focus. On an unverified build with the bundled profile, retain raw asks under the detected build and league without conversion rates or a pricing ledger. These observations cannot establish a trusted equipment valuation.

Click From or To to open Favourites, choose a category and select a 32×32 currency tile. Hover for names. In Favourites, click + to search by name. Choose a currency to add it or select one marked Remove from favourites to unpin it. Search works across categories. Editing either side requests a quote from the local snapshot in that direction. The first exchange refresh is manual. Later updates respect the saved cooldown. Category names are local metadata rules. Savant reads optional artwork from the local profile and shows initials for missing images. Opening the picker makes no network requests.

After a Steam update, the bundled profile can still refresh the public exchange and use the selected league’s hourly prices in Market and Alt+2 currency scans. A confirmed same-version Steam hotfix needs no user approval. A changed client version in the same family isolates market records by version and league. Show the detected version and reviewed family. Automatically recheck pending scans for the current build and league. Keep conflicting and unmatched modifiers in Manual Review. Unknown builds exclude manual rates. See [client compatibility](adr/0015-client-compatibility.md). Blocked knowledge releases cannot use this fallback.
