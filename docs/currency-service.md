# Currency accounting

Register currencies in the [reviewed inventory](stable-identities.md). The ID identifies the resource. Use its label for manual entry. A currency needs no matching action to be available for accounting.

## Test a new pair

In a test inventory add Dawn Dust (dust) and Moon Coin (moon). In Currencies choose Bulk import and enter these synthetic observations.

~~~text
Dawn Dust,3,Ex
Moon Coin,0.5,Dawn Dust
Regal Orb,4,Moon Coin
~~~

Use the current reviewed label for each resource. Choose Moon Coin for accounting and Dawn Dust for display in Market settings. One Regal Orb costs four Moon Coins and displays as two Dawn Dust. The Balanced 150 Ex investment limit converts to 100 Moon Coins. An override saved in Moon Coins retains that denomination. A display change leaves policy and accounting unchanged. A change of accounting unit requires a separate crafting session. Finish the previous session or restore its unit to continue. Confirmed amounts and corrections retain their original unit.

## Framework calls

Pass the active knowledge to marketBook. Supply a CurrencyProvider as its fourth argument to replace the saved exchange feed with an offline snapshot. It returns the league, patch, observation time in milliseconds and pairs of IDs with both traded quantities. The provider may also report failure or an earlier expiry. No provider refresh runs during conversion.

Use scope.accounting for the registered accounting ID and scope.display for an optional presentation ID. The desktop defaults to Ex accounting and automatic display. Entry unit controls new observations. For legacy market reads without accounting, unit sets the projection. Pass an Ex projection to priceInspection when accounting is unset.

Use currencyService(ledger).quote(amount, source, target, now) for direct, inverse and single-intermediate conversions. The result carries the destination ID, route, oldest observation, confidence, liquidity and any refusal reason. Manual observations have no measured volume. A newer observation of the same pair supersedes the older one. Conflicting routes, failed or stale sources, insufficient volume and absent paths cannot support spending. Indicative amounts remain available for review. Captures retain the scoped observations and evaluate at capture time. The legacy reader handles older capture records.

Run the currencyService, activeKnowledge and sessions tests and the reviewed-build Electron test. The tests use fictional records and local fixtures only.

For a scoped ledger, maxHops defaults to four and accepts one through eight. Direct and single-bridge evidence retain their existing priority. When neither exists, compare all shortest permitted paths with per-leg freshness, conflict and capacity checks. Exceeding the traversal budget withholds the quote.

## Framework v4 route policy

The fifth marketBook argument accepts bridges (registered intermediate IDs) and maxHops (one to eight, default four). The ledger carries this policy to currencyService. The selected accounting identity determines the reference. Historical conversions apply the same route limits to their own digest. A configured projection is derived after loading scoped observations, so switching account does not reuse an old projected price. The legacy exchange feed and unconfigured panel retain their historical defaults. A manual or external provider must still satisfy scope, freshness, conflict and liquidity checks.
