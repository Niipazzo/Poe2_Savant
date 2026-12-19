import { selection, matchesBuild } from "./release";
import { release } from "./gameContext";
import { exchangeAmount, type CurrencyBook, type Snapshot } from "./conversion";
import { exchangeBook, projectBook, type MarketQuote } from "./consensus";
import { savedPrices, feedStatus, projectPrices } from "./exchange";
import { exchangeLeague } from "./prices";
import { createHash, randomUUID } from "node:crypto";
import type { Equipment } from "./crafting";
import type { openStorage } from "./storage";
import type { Knowledge } from "./records";
import {
  convert,
  decimal,
  isUnit,
  materials,
  parsePrices,
  activeTypes,
  types,
  type Pin,
  type Scope,
  type Valuation,
} from "./prices";

export function pinItem(item: Equipment): Pin {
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
export function readScope(input: unknown): Scope {
  if (
    !input ||
    typeof input !== "object" ||
    !("league" in input) ||
    !("patch" in input) ||
    !("unit" in input) ||
    !valid(input.league, 64) ||
    !valid(input.patch, 32) ||
    !isUnit(input.unit)
  )
    throw Error("Invalid market settings");
  return {
    league: input.league.trim(),
    patch: input.patch.trim(),
    unit: input.unit,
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
    !selection.blocked && (game ? matchesBuild(game) : !selection.sequence)
  );
}
export function marketBook(
  db: Awaited<ReturnType<typeof openStorage>>,
  game?: import("./gameContext").GameVersion,
  knowledge?: import("./knowledge").ActiveKnowledge,
) {
  const revision = knowledge?.pool.revision;
  function check(scope: { league: string; patch?: string }) {
    if (
      !marketAvailable(game) ||
      (db.revision !== undefined && revision !== db.revision) ||
      (selection.sequence &&
        (!db.revision ||
          scope.league !== release.league ||
          (scope.patch !== undefined && scope.patch !== release.patch)))
    )
      throw Error("Market evidence scope mismatch");
  }
  const supported = [
    ...new Set([
      ...materials,
      ...(knowledge?.actions.flatMap((a) => a.inputs.map((i) => i.name)) ?? []),
    ]),
  ].filter((name) => name !== "Exalted Orb" && !knowledge?.blocked.has(name));
  const resourceIds = Object.fromEntries(
    [...(knowledge?.currencies ?? [])].map(([id, name]) => [name, id]),
  );
  const labels = Object.fromEntries(
    supported.map((n) => [n, knowledge?.resources.get(n)?.label ?? n]),
  );
  const removed = (id: string) => knowledge?.retired.has(id);
  const blocked = (name: string) => knowledge?.blocked.has(name);
  const materialsInUse = new Set(
    knowledge ? knowledge.currencies.values() : materials,
  );
  function eligible(name: string) {
    return name !== "Exalted Orb" && materialsInUse.has(name) && !blocked(name);
  }
  let cache:
    { key: string; book: CurrencyBook; quotes: MarketQuote[] } | undefined;
  async function snapshot(league: string, at: number) {
    const key = "poe2:" + at + ":" + league;
    if (cache?.key === key) return cache;
    const [digest, catalogue] = await Promise.all([
      db.get("digest", key),
      db.get("catalogue", "poe2:" + league),
    ]);
    const book = exchangeBook(
      digest?.kind === "digest" && digest.league === league && digest.at === at
        ? digest.pairs.filter(([a, b]) => !removed(a) && !removed(b))
        : [],
      { league, at },
    );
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
    const result = { key, quotes, book };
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
    return book.convert(amount, from, to, asOf);
  }
  async function save(scope: Scope, pin: Pin | null, input: unknown) {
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
      const rows = parsePrices(input.raw, Object.values(labels)).map(
        ({ name: label, price, currency }): Knowledge => {
          const resource = knowledge?.resources.get(label);
          const name = resource?.name ?? label;
          if (name === "Divine Orb" && currency !== "Ex")
            throw Error("Invalid Divine rate");
          return {
            ...(resource ? { resourceId: resource.id } : {}),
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
      (!isUnit(input.currency) &&
        !(input.type === "As-is" && input.currency === "Chaos")) ||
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
        id: randomUUID(),
        equipment: pin.id,
        source: "manual",
        purpose,
        price: decimal(input.value),
        currency: input.currency,
        ...(note ? { note } : {}),
      },
    ]);
  }

  async function estimate(scope: Scope, pin: Pin) {
    check(scope);
    if (!matches(scope, pin)) return null;
    const rows = await db.find("market", pin.id);
    for (const row of rows) {
      if (
        row.kind === "market" &&
        row.purpose === "As-is" &&
        (row.league ?? "") === scope.league &&
        (row.patch ?? "") === scope.patch &&
        (isUnit(row.currency) || row.currency === "Chaos")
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
        labels: {},
        resourceIds: {},
        pin,
        compatible: false,
        scope,
        items: [],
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
      const [legacy, currency, ...rest] = r.pair.split("/");
      const name =
        r.resourceId && knowledge
          ? knowledge.currencies.get(r.resourceId)
          : legacy;
      if (
        !name ||
        !eligible(name) ||
        !isUnit(currency) ||
        rest.length ||
        (name === "Divine Orb" && currency !== "Ex")
      )
        return [];
      return [{ name, currency, price: r.rate, at: r.at, source: r.source }];
    });
    const primary = await savedPrices(db);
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
    const rate = rates.find((r) => r.name === "Divine Orb");
    const exchange = rate?.price ?? null;
    const costs: Record<string, number | null> = {
      ...(blocked("Exalted Orb")
        ? {}
        : { "Exalted Orb": convert(1, "Ex", scope.unit, exchange) }),
    };
    if (scope.unit === "Div" && !blocked("Divine Orb")) costs["Divine Orb"] = 1;
    for (const r of rates)
      if (eligible(r.name) && !(r.name in costs))
        costs[r.name] = convert(r.price, r.currency, scope.unit, exchange);
    const compatible = !!pin && matches(scope, pin);
    const records = pin && compatible ? await db.find("market", pin.id) : [];
    const values: Partial<Record<Valuation, number | null>> = {};
    const items = records.flatMap((r) => {
      if (
        r.kind !== "market" ||
        !same(r) ||
        (!isUnit(r.currency) &&
          !(r.currency === "Chaos" && r.purpose === "As-is"))
      )
        return [];
      const type = types.find((t) => t === r.purpose);
      if (!type) return [];
      const chaos = costs["Chaos Orb"];
      const converted =
        r.currency === "Chaos"
          ? exchangeAmount(r.price, chaos ?? null)
          : convert(r.price, r.currency, scope.unit, exchange);
      if (type !== "Sale" && type !== "Listing" && !(type in values))
        values[type] = converted;
      return [
        {
          type,
          converted,
          original: r.price,
          currency:
            r.currency === "Chaos"
              ? ("Chaos" as const)
              : r.currency === "Div"
                ? ("Div" as const)
                : ("Ex" as const),
          note: r.note,
          at: r.at,
          source: r.source,
          id: r.id,
        },
      ];
    });
    return {
      game,
      revision,
      manifest: selection.id,
      supported: Object.values(labels),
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
      quotes,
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
  return { save, read, estimate, convertAt };
}
export type MarketData = Awaited<
  ReturnType<ReturnType<typeof marketBook>["read"]>
>;
