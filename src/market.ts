import {
  legacyUnits,
  historicalAliases as abbreviations,
} from "./currencyDefaults";
import { selection, compatibility } from "./release";
import { release } from "./gameContext";
import { describeItem, names as defaults } from "./exchangeCatalogue";
import {
  currencyService,
  type Ledger,
  type CurrencyProvider,
  type Conversion,
} from "./currencyService";
import { type CurrencyBook, type Snapshot } from "./conversion";
import { exchangeBook, projectBook, type MarketQuote } from "./consensus";
import { savedPrices, feedStatus, projectPrices } from "./exchange";
import { exchangeLeague } from "./prices";
import { createHash, randomUUID } from "node:crypto";
import type { Equipment } from "./crafting";
import type { openStorage } from "./storage";
import type { Knowledge } from "./records";
import {
  decimal,
  isUnit,
  parsePrices,
  activeTypes,
  types,
  type Pin,
  type Scope,
  type Valuation,
} from "./prices";

import { stateKey, comparableKeys } from "./valuationState";
export function pinItem(
  item: Equipment,
  view?: import("./actionPools").View,
): Pin {
  const key = view && stateKey(item, view);
  const {
    name,
    category,
    level,
    base,
    properties,
    rarity,
    restrictions,
    mods,
    league,
    patch,
  } = item;
  const lines = mods.map((m) => [m.type, m.text]);
  const digest = createHash("sha256")
    .update(
      JSON.stringify([
        item.identityName ?? name,
        category,
        level,
        base,
        rarity,
        properties,
        restrictions,
        lines,
      ]),
    )
    .digest("hex");
  return {
    id: "scan:1:" + digest,
    ...(key && view
      ? { stateKey: key, comparableKeys: comparableKeys(item, view) }
      : {}),
    rarity,
    name,
    level,
    mods: mods.map((m) => m.text),
    ...(league ? { league } : {}),
    ...(patch ? { patch } : {}),
  };
}
function valid(value: unknown, limit: number): value is string {
  return (
    typeof value === "string" && value.length <= limit && !value.includes("\0")
  );
}
export function readScope(
  input: unknown,
  registered?: ReadonlyMap<string, string>,
): Scope {
  if (
    !input ||
    typeof input !== "object" ||
    !("league" in input) ||
    !("patch" in input) ||
    !("unit" in input) ||
    !valid(input.league, 64) ||
    !valid(input.patch, 32) ||
    (!isUnit(input.unit) &&
      !(valid(input.unit, 512) && registered?.has(input.unit)))
  )
    throw Error("Invalid market settings");
  return {
    league: input.league.trim(),
    patch: input.patch.trim(),
    unit: input.unit,
    ...("accounting" in input && valid(input.accounting, 512)
      ? { accounting: input.accounting }
      : {}),
    ...("display" in input && valid(input.display, 512)
      ? { display: input.display }
      : {}),
  };
}
function matches(scope: Scope, pin: Pin) {
  return (
    (!pin.league || scope.league === pin.league) &&
    (!pin.patch || scope.patch === pin.patch)
  );
}
export function marketAvailable(
  game: import("./gameContext").GameVersion | undefined,
) {
  return (
    selection.capabilities.includes("market") &&
    !selection.blocked &&
    (game ? compatibility(game) !== "unknown" : !selection.sequence)
  );
}
// A public exchange hour is identified by league and timestamp. Only the
// bundled profile can browse it independently of verified game mechanics.
export function exchangeAvailable(
  game: import("./gameContext").GameVersion | undefined,
) {
  return (
    marketAvailable(game) ||
    (!selection.sequence &&
      !selection.blocked &&
      selection.capabilities.includes("market"))
  );
}
export function marketBook(
  db: Awaited<ReturnType<typeof openStorage>>,
  game?: import("./gameContext").GameVersion,
  knowledge?: import("./knowledge").ActiveKnowledge,
  adapter?: CurrencyProvider,
  policy: Pick<Ledger, "bridges" | "maxHops"> = {},
) {
  const revision = knowledge?.pool.revision;
  function check(scope: { league: string; patch?: string }) {
    if (
      !marketAvailable(game) ||
      (compatibility(game) === "family" && scope.patch !== game?.patch) ||
      (db.revision !== undefined && revision !== db.revision) ||
      (selection.sequence &&
        (!db.revision ||
          scope.league !== release.league ||
          (scope.patch !== undefined && scope.patch !== release.patch)))
    )
      throw Error("Market evidence scope mismatch");
  }
  const resourceIds = Object.fromEntries(
    [...(knowledge?.currencies ?? defaults)].map(([id, name]) => [name, id]),
  );
  const supported = Object.keys(resourceIds);
  const labels = Object.fromEntries(
    supported.map((n) => [n, knowledge?.resources.get(n)?.label ?? n]),
  );
  const units = Object.fromEntries(
    supported.map((n) => [resourceIds[n]!, labels[n]!]),
  );
  const lookup = (token: string) =>
    Object.hasOwn(units, token)
      ? token
      : Object.hasOwn(resourceIds, token)
        ? resourceIds[token]
        : !selection.format && Object.hasOwn(abbreviations, token)
          ? resourceIds[abbreviations[token]!]
          : undefined;
  const removed = (id: string) => knowledge?.retired.has(id);
  const blocked = (name: string) => knowledge?.blocked.has(name);
  function eligible(name: string) {
    return Object.hasOwn(resourceIds, name) && !blocked(name);
  }
  let cache:
    | {
        key: string;
        book: CurrencyBook;
        pairs: import("./conversion").Pair[];
        quotes: MarketQuote[];
      }
    | undefined;
  async function snapshot(league: string, at: number) {
    const key = "poe2:" + at + ":" + league;
    if (cache?.key === key) return cache;
    const [digest, catalogue] = await Promise.all([
      db.get("digest", key),
      db.get("catalogue", "poe2:" + league),
    ]);
    const pairs =
      digest?.kind === "digest" && digest.league === league && digest.at === at
        ? digest.pairs.filter(([a, b]) => !removed(a) && !removed(b))
        : [];
    const book = exchangeBook(pairs, { league, at });
    const quotes = projectBook(
      book,
      catalogue?.kind === "catalogue" && catalogue.league === league
        ? Object.fromEntries(
            Object.entries(catalogue.lastSeen).filter(([id]) => !removed(id)),
          )
        : {},
      at,
      knowledge?.currencies,
    );
    const result = { key, quotes, book, pairs };
    if (
      digest?.kind === "digest" &&
      digest.league === league &&
      digest.at === at
    )
      cache = result;
    return result;
  }
  // Only the requested digest can resolve a historical quote, even if a newer feed exists.
  async function convertAt(
    scope: Snapshot,
    amount: number,
    from: string,
    to: string,
    asOf: number,
  ) {
    check(scope);
    const { book } = await snapshot(scope.league, scope.at);
    return book.convert(
      amount,
      from,
      to,
      asOf,
      policy.bridges ? new Set(policy.bridges) : undefined,
      policy.maxHops ?? 4,
    );
  }
  async function save(
    scope: Scope,
    pin: Pin | null,
    input: unknown,
    receipt?: { id: string; corrects?: string },
  ) {
    check(scope);
    const meta = {
      at: Date.now(),
      ...(scope.league ? { league: scope.league } : {}),
      ...(scope.patch ? { patch: scope.patch } : {}),
    };
    if (!input || typeof input !== "object" || !("kind" in input))
      throw Error("Invalid submission");
    if (
      input.kind === "rates" &&
      "raw" in input &&
      typeof input.raw === "string" &&
      "source" in input &&
      (input.source === "manual" || input.source === "paste")
    ) {
      const source = input.source;
      const rows = parsePrices(input.raw, Object.values(labels), units).map(
        ({ name: label, price, currency }): Knowledge => {
          const resource = knowledge?.resources.get(label);
          const name = resource?.name ?? label;
          const quoteId = lookup(currency);
          if (
            !quoteId ||
            !Object.hasOwn(units, quoteId) ||
            quoteId === resourceIds[name]
          )
            throw Error("Invalid currency pair");
          return {
            resourceId: resourceIds[name]!,
            quoteId,
            ...meta,
            kind: "currency",
            id: randomUUID(),
            pair: name + "/" + currency,
            rate: price,
            source,
          };
        },
      );
      if (
        rows.some(
          (r) => r.kind === "currency" && blocked(r.pair.split("/")[0]!),
        )
      )
        throw Error("Retired currency");
      return db.save(rows);
    }
    if (
      input.kind !== "item" ||
      !pin ||
      !("id" in input) ||
      input.id !== pin.id ||
      !matches(scope, pin) ||
      !("type" in input) ||
      !("note" in input) ||
      !valid(input.note, 240) ||
      !("currency" in input) ||
      !valid(input.currency, 512) ||
      !Object.hasOwn(units, lookup(input.currency) ?? "") ||
      !("value" in input) ||
      !valid(input.value, 32)
    )
      throw Error("Invalid or changed item");
    const purpose = activeTypes.find((t) => t === input.type);
    const note = input.note.trim();
    if (!purpose || (!note && purpose !== "As-is"))
      throw Error("Missing observation details");
    await db.save([
      {
        ...meta,
        kind: "market",
        id: receipt?.id ?? randomUUID(),
        ...(receipt?.corrects ? { corrects: receipt.corrects } : {}),
        equipment: pin.id,
        ...(pin.stateKey ? { stateKey: pin.stateKey } : {}),
        source: "manual",
        purpose,
        price: decimal(input.value),
        currency: input.currency,
        currencyId: lookup(input.currency)!,
        ...(note ? { note } : {}),
      },
    ]);
  }

  async function estimate(scope: Scope, pin: Pin) {
    check(scope);
    if (!matches(scope, pin)) return null;
    const rows = await db.find("market", pin.id);
    const superseded = new Set(
      rows.flatMap((r) =>
        r.kind === "market" && r.corrects ? [r.corrects] : [],
      ),
    );
    for (const row of rows) {
      if (superseded.has(row.id)) continue;
      if (
        row.kind === "market" &&
        row.purpose === "As-is" &&
        (row.league ?? "") === scope.league &&
        (row.patch ?? "") === scope.patch &&
        Object.hasOwn(units, row.currencyId ?? lookup(row.currency) ?? "")
      )
        return { price: row.price, currency: row.currency, at: row.at };
    }
    return null;
  }
  async function read(
    scope: Scope,
    pin: Pin | null,
  ): Promise<Awaited<ReturnType<typeof readActive>>> {
    if (!marketAvailable(game))
      return {
        game,
        revision,
        manifest: selection.id,
        supported: [],
        units: {},
        ledger: null,
        conversions: {},
        labels: {},
        resourceIds: {},
        pin,
        compatible: false,
        scope,
        items: [],
        sales: [],
        values: {},
        costs: {},
        exchange: null,
        rates: [],
        quotes: [],
        snapshotAt: undefined,
        exchangeSource: undefined,
        provider: null,
        feed: null,
      };
    return readActive(scope, pin);
  }
  async function readActive(scope: Scope, pin: Pin | null) {
    check(scope);
    const same = (row: Knowledge) =>
      (row.league ?? "") === scope.league && (row.patch ?? "") === scope.patch;
    const manual = (await db.rates(scope.league, scope.patch)).flatMap((r) => {
      if (r.kind !== "currency") return [];
      const [legacy, token] = r.pair.split("/");
      const currency =
        r.quoteId && (!isUnit(token) || lookup(token) !== r.quoteId)
          ? r.quoteId
          : token;
      const name =
        r.resourceId && knowledge
          ? knowledge.currencies.get(r.resourceId)
          : legacy;
      if (
        !name ||
        !eligible(name) ||
        !currency ||
        !Object.hasOwn(units, r.quoteId ?? lookup(currency) ?? "")
      )
        return [];
      return [{ name, currency, price: r.rate, at: r.at, source: r.source }];
    });
    const primary = adapter ? undefined : await savedPrices(db);
    const selected =
      primary?.leagues?.includes(scope.league) &&
      scope.league !== exchangeLeague
        ? await savedPrices(db, scope.league)
        : undefined;
    const saved =
      selected && primary
        ? { ...selected, next: primary.next, failed: primary.failed }
        : primary;
    const feed =
      scope.league === saved?.league &&
      (!scope.patch || scope.patch === (game?.patch ?? release.patch))
        ? saved
        : undefined;
    // Reprice #30 digests locally, including upgrades made while offline.
    const quotes = feed?.items
      ? (await snapshot(feed.league, feed.at)).quotes
      : [];
    const computed = projectPrices(quotes);
    const current = new Set(computed.map((p) => p.name));
    const stored = (feed?.prices ?? []).filter(
      (p) =>
        !knowledge?.blocked.size &&
        !current.has(p.name) &&
        !blocked(p.name) &&
        !knowledge?.retired.has(p.name),
    );
    const providerPrices: NonNullable<typeof feed>["prices"] = [
      ...computed,
      ...stored,
    ];
    const rates = [
      ...manual,
      ...providerPrices.map((r) => ({
        ...r,
        source: r.legacy
          ? "poe.ninja · Stale price"
          : r.retainedAt === undefined
            ? "GGG"
            : "GGG · Stale price",
        at: r.retainedAt ?? feed?.at ?? 0,
      })),
    ].sort((a, b) => b.at - a.at);
    const rate = rates.find(
      (r) => r.name === legacyUnits.Div && r.currency === "Ex",
    );
    let exchange = selection.format ? null : (rate?.price ?? null);
    const provider = adapter
      ? await adapter(scope)
      : feed?.items
        ? {
            league: scope.league,
            patch: scope.patch,
            at: feed.at,
            pairs: (await snapshot(feed.league, feed.at)).pairs,
            failed: feed.failed,
            expiresAt: feedStatus(feed).staleAt,
          }
        : null;
    const account = scope.accounting || lookup(scope.unit) || scope.unit;
    const ledger: Ledger = {
      ...policy,
      league: scope.league,
      patch: scope.patch,
      account,
      names: resourceIds,
      labels,
      provider: provider
        ? {
            ...provider,
            pairs: provider.pairs.filter(
              ([a, b]) => Object.hasOwn(units, a) && Object.hasOwn(units, b),
            ),
          }
        : null,
      manual: manual.map((r) => ({
        from: resourceIds[r.name]!,
        to: lookup(r.currency)!,
        price: r.price,
        at: r.at,
      })),
    };
    const fx = currencyService(ledger),
      now = Date.now();
    const costs: Record<string, number | null> = {},
      conversions: Record<string, Conversion> = {};
    for (const [name, id] of Object.entries(resourceIds)) {
      const q = fx.quote(1, id, account, now);
      conversions[name] = q;
      if (q.amount !== null) costs[name] = q.amount;
    }
    if (!selection.format && (adapter || ledger.manual.length))
      exchange = fx.quote(
        1,
        resourceIds[legacyUnits.Div] ?? "",
        resourceIds[legacyUnits.Ex] ?? "",
        now,
      ).amount;
    if (provider)
      for (const [name, id] of Object.entries(resourceIds)) {
        if (rates.some((r) => r.name === name) || id === account) continue;
        const q = fx.quote(1, id, account, now);
        if (q.amount !== null && q.route.length > 1)
          rates.push({
            name,
            price: q.amount,
            currency: account,
            source: adapter ? "Provider" : "GGG",
            at: q.at,
          });
      }
    const compatible = !!pin && matches(scope, pin);
    const records = pin && compatible ? await db.find("market", pin.id) : [];
    const values: Partial<Record<Valuation, number | null>> = {};
    const project = (r: Knowledge) => {
      if (
        r.kind !== "market" ||
        !same(r) ||
        !Object.hasOwn(units, r.currencyId ?? lookup(r.currency) ?? "")
      )
        return [];
      const type = types.find((t) => t === r.purpose);
      if (!type) return [];
      const conversion = fx.quote(
        r.price,
        r.currencyId ?? lookup(r.currency)!,
        account,
        now,
      );
      const converted = conversion.amount;
      if (type !== "Sale" && type !== "Listing" && !(type in values))
        values[type] = converted;
      return [
        {
          type,
          converted,
          corrects: r.corrects ?? null,
          original: r.price,
          currency: r.currency,
          currencyId: r.currencyId ?? lookup(r.currency)!,
          conversion,
          note: r.note,
          at: r.at,
          source: r.source,
          id: r.id,
        },
      ];
    };
    const superseded = new Set(
      records.flatMap((r) =>
        r.kind === "market" && same(r) && r.corrects ? [r.corrects] : [],
      ),
    );
    const items = records.filter((r) => !superseded.has(r.id)).flatMap(project);
    const sales =
      compatible && pin?.comparableKeys?.length
        ? (await db.sales(pin.comparableKeys)).flatMap((r) =>
            r.kind === "market" && r.stateKey
              ? project(r).map((x) => ({ ...x, state: r.stateKey! }))
              : [],
          )
        : [];
    return {
      sales,
      game,
      revision,
      manifest: selection.id,
      supported: Object.values(labels),
      units,
      ledger: ledger as Ledger | null,
      conversions,
      labels,
      resourceIds,
      pin,
      compatible,
      scope,
      items,
      values,
      costs,
      exchange,
      rates,
      quotes:
        adapter || scope.accounting || policy.bridges || policy.maxHops
          ? projectBook(
              exchangeBook(ledger.provider?.pairs ?? [], {
                league: scope.league,
                at: ledger.provider?.at ?? 0,
              }),
              {},
              now,
              knowledge?.currencies,
              {
                reference: account,
                ...(policy.bridges ? { bridges: new Set(policy.bridges) } : {}),
                maxHops: policy.maxHops ?? 4,
              },
            ).map((row) => {
              const q = fx.quote(1, row.id, account, now);
              return {
                ...row,
                price: q.trusted ? q.amount : null,
                confidence: q.confidence as MarketQuote["confidence"],
                liquidity: q.liquidity,
              };
            })
          : quotes,
      snapshotAt: feed?.at,
      exchangeSource: rate?.source,
      provider: saved
        ? {
            ...feedStatus(saved),
            ...(feed ? { count: providerPrices.length } : {}),
          }
        : null,
      feed:
        feed && (feed.items || feed.prices.length) ? feedStatus(feed) : null,
    };
  }
  async function publicLedger(scope: Scope): Promise<Ledger | null> {
    if (
      !exchangeAvailable(game) ||
      selection.sequence ||
      adapter ||
      (db.revision !== undefined && db.revision !== revision)
    )
      return null;
    const primary = await savedPrices(db);
    const feed =
      primary?.league === scope.league
        ? primary
        : primary?.leagues?.includes(scope.league)
          ? await savedPrices(db, scope.league)
          : undefined;
    const provider =
      feed && primary && feed.at === primary.at && feed.items
        ? {
            league: scope.league,
            patch: "",
            at: feed.at,
            pairs: (await snapshot(scope.league, feed.at)).pairs,
            failed: primary.failed,
            expiresAt: feedStatus(feed).staleAt,
          }
        : null;
    return {
      league: scope.league,
      patch: "",
      account: scope.accounting || lookup(scope.unit) || scope.unit,
      names: resourceIds,
      labels,
      manual: [],
      provider,
    };
  }
  // Exchange-only IDs never become crafting resources or accounting units.
  async function exchangeLedger(
    scope: Scope,
    aliases: ReadonlyMap<string, string> = new Map(),
  ) {
    const l = marketAvailable(game)
      ? (await read(scope, null)).ledger
      : await publicLedger(scope);
    if (!l || adapter || selection.sequence || !l.provider) return l;
    const { pairs } = await snapshot(scope.league, l.provider.at);
    const known = new Set(Object.values(l.names));
    const names = { ...l.names },
      labels = { ...l.labels };
    for (const [a, b] of pairs)
      for (const id of [a, b]) {
        if (known.has(id) || !id.startsWith("Metadata/Items/") || removed(id))
          continue;
        const label = aliases.get(id) ?? describeItem(id).label;
        if (blocked(label)) continue;
        known.add(id);
        names[id] = id;
        labels[id] = label;
      }
    return {
      ...l,
      names,
      labels,
      provider: {
        ...l.provider,
        pairs: pairs.filter(([a, b]) => known.has(a) && known.has(b)),
      },
    };
  }
  return { save, read, estimate, convertAt, exchangeLedger };
}
export type MarketData = Awaited<
  ReturnType<ReturnType<typeof marketBook>["read"]>
>;
