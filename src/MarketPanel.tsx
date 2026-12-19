import { currencyService } from "./currencyService";
import { PriceContext, usePriceDisplay } from "./PriceContext";
import { PriceDisplay, type SmallUnit } from "./priceDisplay";
import {
  categories,
  describeItem,
  legacyLabel,
  listingRows,
  revision,
  type Listing,
} from "./exchangeCatalogue";
import { byVolume, displayName, type MarketQuote } from "./consensus";
import { Workbench, craftSections, type CraftSection } from "./Workbench";
import { presets, type Limits, type Profile, type Profiles } from "./financial";
import { divineName, currencyPrice, convert, exchangeLeague } from "./prices";
import { useEffect, useRef, useState } from "react";
import type { MarketData } from "./market";
import {
  parsePrices,
  activeTypes as types,
  isUnit,
  decimal,
  type Unit,
  type RequestMarket,
  type Scope,
  type Valuation,
} from "./prices";

const labels = {
  "As-is": "Sell now estimate",
  Listing: "Comparable listing",
  Sale: "Confirmed sale",
  Hit: "Successful craft estimate",
  Miss: "Failed craft estimate",
  Checked: "Confirm sell-now value for full rare boots",
  BodyLow: "Boots · 80–99 life · Low sale value",
  BodyHigh: "Boots · 80–99 life · High sale value",
  GreaterLow: "Boots · 100–119 life · Low sale value",
  GreaterHigh: "Boots · 100–119 life · High sale value",
};
function UnitSelect({
  units = {},
  unit,
  change,
}: {
  units?: Record<string, string>;
  unit: Unit;
  change: (u: Unit) => void;
}) {
  return (
    <select
      value={unit}
      onChange={(e) => {
        if (isUnit(e.target.value) || Object.hasOwn(units, e.target.value))
          change(e.target.value);
      }}
    >
      <option>Ex</option>
      <option>Div</option>
      {Object.entries(units).map(([id, label]) => (
        <option key={id} value={id}>
          {label}
        </option>
      ))}
    </select>
  );
}
function PriceEditor({
  data,
  send,
  dirty,
}: {
  dirty: (value: boolean) => void;
  data: MarketData;
  send: (r: RequestMarket) => Promise<boolean>;
}) {
  const [manual, edit] = useState(false);
  const [bulk, setBulk] = useState(false);
  const materials = data.supported;
  const [name, setName] = useState(
    materials.includes(divineName) ? divineName : (materials[0] ?? ""),
  );
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Unit>("Ex");
  const [paste, setPaste] = useState("");
  useEffect(() => dirty(Boolean(amount || paste)), [dirty, amount, paste]);
  const raw = bulk ? paste : [name, amount, currency].join(",");
  let warning = "",
    count = 0;
  if (bulk ? paste : amount) {
    try {
      count = parsePrices(raw, materials, data.units).length;
    } catch (error) {
      warning = error instanceof Error ? error.message : "Invalid prices";
    }
  }
  const save = async () => {
    if (
      await send({
        op: "save",
        entry: { kind: "rates", raw, source: bulk ? "paste" : "manual" },
      })
    ) {
      setPaste("");
      setAmount("");
      setBulk(false);
    }
  };
  return (
    <>
      {data.feed && (
        <button onClick={() => edit(!manual)}>
          {manual ? "Hide entry" : "Enter prices manually"}
        </button>
      )}
      <div hidden={!!data.feed && !manual}>
        <div className="market-line">
          <h2>{bulk ? "Import prices" : "Unit price"}</h2>
          <button
            onClick={() => {
              setAmount("");
              setPaste("");
              setBulk(!bulk);
            }}
          >
            {bulk ? "Single price" : "Bulk import"}
          </button>
        </div>
        {bulk ? (
          <>
            <label>
              Price rows
              <textarea
                rows={4}
                placeholder={"Divine Orb,240,Ex\nPerfect Regal Orb,0.25,Div"}
                value={paste}
                onChange={(e) => setPaste(e.target.value)}
              />
            </label>
            <p>
              Paste name, unit price and a registered unit. Use commas or tabs,
              one row per material without headers.
            </p>
            <details>
              <summary>Supported names</summary>
              {materials.map((m) => (
                <div key={m}>{m}</div>
              ))}
            </details>
          </>
        ) : (
          <>
            <label>
              Currency or material
              <select value={name} onChange={(e) => setName(e.target.value)}>
                {materials.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <div className="market-line">
              <label>
                Price for one
                <input
                  inputMode="decimal"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
              {
                <label>
                  Currency
                  <UnitSelect
                    units={data.units}
                    unit={currency}
                    change={setCurrency}
                  />
                </label>
              }
            </div>
          </>
        )}
        {warning && <p role="alert">{warning}</p>}
        <button
          className="preview"
          disabled={!count}
          onClick={() => void save()}
        >
          {bulk
            ? "Import " + count + (count === 1 ? " price" : " prices")
            : "Save price"}
        </button>
      </div>
    </>
  );
}
const defaults = [
  "Divine Orb",
  "Chaos Orb",
  "Vaal Orb",
  "Orb of Alchemy",
  "Perfect Orb of Augmentation",
  "Perfect Orb of Transmutation",
  "Omen of Abyssal Echoes",
  "Omen of Light",
];
const groups = ["All", "Essentials", "Crafting"];
function PriceList({
  data,
  now,
  active,
}: {
  data: MarketData & { listings?: readonly Listing[] };
  now: number;
  active: boolean;
}) {
  const [pins, setPins] = useState<[string, number][]>([]);
  const [failed, fail] = useState(false);
  const [group, select] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  function savePin(name?: string, value?: number) {
    void window.savant
      .pins(name, value)
      .then((rows) => {
        setPins(rows);
        fail(false);
      })
      .catch(() => fail(true));
  }
  useEffect(() => savePin(), []);
  useEffect(() => {
    if (active) {
      input.current?.focus();
      input.current?.select();
    }
  }, [active]);
  const order = new Map(defaults.map((name, i) => [name, i < 4 ? 1 : 2]));
  for (const [name, value] of pins) order.set(name, value);
  const pinKey = (q: MarketQuote) =>
    data.resourceIds[q.name] ??
    (q.name.startsWith("Metadata/") ? q.id : q.name);
  const priority = (q: MarketQuote) =>
    order.get(pinKey(q)) ??
    order.get(q.name) ??
    order.get(legacyLabel(q.id)) ??
    0;
  const rank = new Map([...order.keys()].map((name, i) => [name, i]));

  const position = (q: MarketQuote) =>
    rank.get(pinKey(q)) ??
    rank.get(q.name) ??
    rank.get(legacyLabel(q.id)) ??
    Number.MAX_SAFE_INTEGER;
  const [query, filter] = useState("");
  const [limit, show] = useState(60);
  const latest = new Map<string, MarketData["rates"][number]>();
  for (const rate of data.rates)
    if (!latest.has(rate.name)) latest.set(rate.name, rate);
  const rows: MarketQuote[] = [...data.quotes];
  const names = new Set(rows.map((q) => q.name));
  for (const name of latest.keys())
    if (!names.has(name))
      rows.push({
        id: data.resourceIds[name] ?? name,
        name,
        units: null,
        price: null,
        confidence: "Unpriced",
        routes: [],
      });
  const divisorRate = latest.get(divineName);
  const isStale = (rate: MarketData["rates"][number]) =>
    PriceDisplay.isStale(rate, data.feed, now);
  const display = usePriceDisplay();
  const fx = data.ledger ? currencyService(data.ledger) : null;
  const [displayUnit, setDisplayUnit] = useState<Unit>("Auto");
  useEffect(() => setDisplayUnit("Auto"), [display.rates.small]);
  const divisor = data.quotes.find((q) => q.name === divineName);

  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const listings = listingRows(data.listings ?? [], data.scope.league);
  const offers = new Map(listings.map((x) => [x.key, x]));
  for (const offer of listings)
    rows.push({
      id: offer.key,
      name: offer.name,
      price: null,
      units: null,
      confidence: "Unpriced",
      routes: [],
    });
  function present(q: MarketQuote) {
    const offer = offers.get(q.id);
    const r = offer ? undefined : latest.get(q.name);
    const raw = offer ?? r;
    const auto =
      raw && raw.price !== null
        ? display.amount(raw.price, raw.currency)
        : null;
    const target = data.scope.display || data.scope.accounting;
    const unit =
      displayUnit === "Auto"
        ? target && !offer && fx?.resolve(q.id)
          ? (data.units[target] ?? target)
          : (auto?.unit ?? "Ex")
        : displayUnit;
    const selected =
      displayUnit === "Auto"
        ? data.scope.display || data.scope.accounting
        : displayUnit;
    const evidence =
      selected && fx && !offer && fx.resolve(q.id)
        ? fx.quote(1, q.id, selected, now)
        : null;
    const value = evidence
      ? evidence.amount
      : displayUnit === "Auto"
        ? (auto?.value ?? null)
        : raw && raw.price !== null
          ? convert(raw.price, raw.currency, displayUnit, data.exchange)
          : null;
    const chaosRate = latest.get("Chaos Orb");
    const stale = evidence
      ? evidence.reason === "Stale"
      : !!(offer ? now >= offer.staleAt : r && isStale(r)) ||
        !!(
          raw &&
          raw.currency !== unit &&
          divisorRate &&
          isStale(divisorRate)
        ) ||
        !!(unit === "Chaos" && chaosRate && isStale(chaosRate));
    // Manual observations keep the currency classification even when pinned by provider ID.
    const item = describeItem(names.has(q.name) ? q.id : q.name);
    return {
      q,
      unit,
      r,
      offer,
      value,
      stale,
      conversion: evidence ?? data.conversions[q.name],
      at: evidence?.at || (raw?.at ?? data.snapshotAt),
      category: offer ? "Listings · " + offer.category : item.category,
      label: offer
        ? [
            offer.name,
            offer.variant,
            offer.corrupted ? "Corrupted" : "Uncorrupted",
          ]
            .filter(Boolean)
            .join(" · ")
        : data.labels[q.name] && data.labels[q.name] !== q.name
          ? data.labels[q.name]!
          : item.label,
      derived: item.derived,
    };
  }
  const choices = [
    ...categories,
    ...new Set(listings.map((x) => "Listings · " + x.category)),
  ];
  const normalizeSearch = (text: string) =>
    text.toLowerCase().replace(/['’]/g, "");
  const term = normalizeSearch(query.trim());
  const tokens = term.split(/\s+/);
  const matches = rows
    .map(present)
    .filter(({ q, label, offer, stale, value }) => {
      if (group && (offer || priority(q) !== group)) return false;
      if (
        (status === "Stale" && !stale) ||
        (status === "Unpriced" && value !== null)
      )
        return false;
      const search = normalizeSearch(
        [
          q.name,
          offer?.id ?? q.id,
          label,
          offer ? "" : legacyLabel(q.id),
          label.replace("Perfect Orb of", "T3").replace("Greater Orb of", "T2"),
        ].join(" "),
      );
      return tokens.every((word) =>
        offer && (word === "corrupted" || word === "uncorrupted")
          ? offer.corrupted === (word === "corrupted")
          : search.includes(word),
      );
    });
  const counts = new Map<string, number>();
  for (const row of matches)
    counts.set(row.category, (counts.get(row.category) ?? 0) + 1);

  const found = matches
    .filter((row) => !category || row.category === category)
    .sort(({ q: a, offer: left }, { q: b, offer: right }) =>
      left || right
        ? left && right
          ? a.name.localeCompare(b.name)
          : left
            ? 1
            : -1
        : (priority(a) || 3) - (priority(b) || 3) ||
          (priority(a) ? position(a) - position(b) : byVolume(a, b)),
    );
  useEffect(() => {
    if (list.current) list.current.scrollTop = 0;
    show(60);
  }, [query, group, category, status, displayUnit, data.scope.league]);
  return (
    <div className="bench-card currency-list">
      <div className="price-title">
        <h2>Latest prices</h2>
        <div
          className="pin-tabs unit-switch"
          role="group"
          aria-label="Show prices in"
        >
          {(["Auto", "Ex", "Div"] as const).map((option) => (
            <button
              key={option}
              aria-pressed={displayUnit === option}
              onClick={() => setDisplayUnit(option)}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
      <div className="quick-find">
        <label>
          Find currency
          <input
            type="search"
            ref={input}
            value={query}
            onChange={(e) => {
              filter(e.target.value);
              show(60);
            }}
            placeholder="Name, ID or tier · try t3 aug"
          />
        </label>
        <div className="pin-tabs">
          {groups.map((label, i) => (
            <button
              key={i}
              aria-label={
                label === "Crafting" ? "Crafting currencies" : undefined
              }
              aria-pressed={group === i}
              onClick={() => {
                select(i);
                input.current?.focus();
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="exchange-filters">
        <select
          aria-label="Exchange category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All categories · {matches.length}</option>
          {choices.map((c) => (
            <option key={c} value={c}>
              {c} · {counts.get(c) ?? 0}
            </option>
          ))}
        </select>
        <select
          aria-label="Price status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All prices</option>
          <option>Stale</option>
          <option>Unpriced</option>
        </select>
        <button
          className="preview"
          onClick={() => {
            setCategory("");
            setStatus("");
            filter("");
            select(0);
            input.current?.focus();
          }}
        >
          Clear filters
        </button>
      </div>
      {failed && <p role="alert">Could not save currency pins.</p>}
      {!rows.length ? (
        <p>
          No prices yet. Start with the price of one Divine Orb in Exalted Orbs.
        </p>
      ) : !found.length ? (
        <p>No matching items.</p>
      ) : (
        <div className="rate-head">
          <span>Item · {found.length}</span>
          <span>Units traded ↓</span>
          <span>Price</span>
        </div>
      )}
      <div className="rate-scroll" ref={list}>
        {found
          .slice(0, limit)
          .map(
            ({
              q,
              unit,
              r,
              offer,
              stale,
              value,
              at,
              label,
              category: section,
              conversion,
              derived,
            }) => {
              if (offer)
                return (
                  <details key={offer.key} className="rate-row">
                    <summary>
                      <strong>{label}</strong>
                      <span>—</span>
                      <b>{currencyPrice(value, unit)}</b>
                      <small>
                        {section} · {offer.source} · {offer.count} listings ·{" "}
                        {Math.max(0, Math.floor((now - offer.at) / 60000))} min
                        ago{stale ? " · Stale" : ""}
                      </small>
                    </summary>
                    <div className="rate-evidence">
                      Asking price ·{" "}
                      {display.format(offer.price, offer.currency, true)} ·{" "}
                      {new Date(offer.at).toLocaleString()} · {offer.id}
                    </div>
                  </details>
                );
              const source = conversion?.reason
                ? conversion.reason
                : r?.source === "GGG"
                  ? q.confidence
                  : (r?.source ?? "Unpriced");
              return (
                <details className="rate-row" key={q.id}>
                  <summary>
                    <strong
                      data-group={priority(q)}
                      title={priority(q) ? groups[priority(q)] : undefined}
                    >
                      {label}
                    </strong>
                    <span>{q.units?.toLocaleString("en-US") ?? "—"}</span>
                    <b>{currencyPrice(value, unit)}</b>
                    <small>
                      {section} · {r?.source === "GGG" ? "GGG trades · " : ""}
                      {source}
                      {stale && !source.includes("Stale") ? " · Stale" : ""}
                      {at !== undefined
                        ? " · " +
                          Math.max(0, Math.floor((now - at) / 60000)) +
                          " min ago"
                        : ""}
                      {unit === "Div" &&
                      r?.currency === "Ex" &&
                      divisor &&
                      data.exchangeSource === "GGG"
                        ? " · Div: " + divisor.confidence
                        : ""}
                    </small>
                  </summary>
                  <div className="rate-evidence">
                    {conversion && (
                      <small>
                        {conversion.reason || conversion.confidence} ·{" "}
                        {conversion.route
                          .map((id) => data.units[id] ?? id)
                          .join(" → ")}{" "}
                        · Capacity {conversion.liquidity ?? "—"}{" "}
                        {conversion.at
                          ? new Date(conversion.at).toLocaleString()
                          : ""}
                      </small>
                    )}
                    <label>
                      Pin group
                      <select
                        value={priority(q)}
                        onChange={(e) =>
                          savePin(pinKey(q), Number(e.target.value))
                        }
                      >
                        <option value="0">Unpinned</option>
                        <option value="1">Essentials</option>
                        <option value="2">Crafting</option>
                      </select>
                    </label>
                    <small>
                      Catalogue v{revision.version} ·{" "}
                      {derived ? "Label derived from ID" : "Mapped name"} ·{" "}
                      {section}
                    </small>
                    {value === null && (
                      <p>
                        {r
                          ? "Missing Divine exchange rate."
                          : q.units === null
                            ? "No activity in this snapshot."
                            : q.units === 0
                              ? "Zero traded volume."
                              : "No supported price path."}
                      </p>
                    )}
                    {r &&
                      r.currency !== unit &&
                      unit === "Div" &&
                      data.exchange !== null && (
                        <p>
                          1 Div = {currencyPrice(data.exchange, "Ex")} ·{" "}
                          {data.exchangeSource}
                        </p>
                      )}
                    {r && (
                      <div>
                        {r.source} · {display.format(r.price, r.currency, true)}{" "}
                        · {new Date(r.at).toLocaleString()}
                      </div>
                    )}
                    {data.snapshotAt !== undefined && names.has(q.name) && (
                      <>
                        <div>
                          GGG · PoE2 · {data.scope.league} · Hour ending{" "}
                          {new Date(data.snapshotAt).toLocaleString()}
                        </div>
                        <small>{q.id}</small>
                        {q.routes.map((path) => (
                          <p key={path.legs[0]?.[1]}>
                            {path.legs
                              .map(
                                ([a, b, x, y]) =>
                                  x.toLocaleString("en-US") +
                                  " " +
                                  displayName(a) +
                                  " → " +
                                  y.toLocaleString("en-US") +
                                  " " +
                                  displayName(b),
                              )
                              .join(" · ")}{" "}
                            ·{" "}
                            {displayUnit === "Auto"
                              ? display.format(path.price, "Ex", true)
                              : currencyPrice(
                                  convert(
                                    path.price,
                                    "Ex",
                                    displayUnit,
                                    data.exchange,
                                  ),
                                  displayUnit,
                                )}
                            {path.thin ? " · Thin" : ""}
                            {path.price === q.price ? " · GGG estimate" : ""}
                          </p>
                        ))}
                        {!q.routes.length && q.confidence !== "Reference" && (
                          <p>
                            No current conversion path with positive volume.
                          </p>
                        )}
                        {q.confidence === "Reference" && (
                          <p>Exalted Orb is the unit of account.</p>
                        )}
                      </>
                    )}
                  </div>
                </details>
              );
            },
          )}
        {found.length > limit && (
          <button className="preview" onClick={() => show(limit + 60)}>
            Show more · {found.length - limit} remaining
          </button>
        )}
        {!category &&
          !status &&
          !group &&
          !term &&
          data.rates.length > latest.size && (
            <details>
              <summary>Price history</summary>
              {data.rates
                .filter((r) => latest.get(r.name) !== r)
                .map((r, i) => (
                  <div key={i}>
                    {data.labels[r.name] !== undefined &&
                    data.labels[r.name] !== r.name
                      ? data.labels[r.name]
                      : displayName(r.name)}{" "}
                    · {display.format(r.price, r.currency, true)} · {r.source} ·{" "}
                    {new Date(r.at).toLocaleString()}
                  </div>
                ))}
            </details>
          )}
      </div>{" "}
    </div>
  );
}
type Send = (request: RequestMarket) => Promise<boolean>;
function EquipmentEditor({
  latest,
  data,
  send,
  dirty,
}: {
  latest: { id: string; name: string } | null;
  data: MarketData;
  send: Send;
  dirty: (value: boolean) => void;
}) {
  const [confirmed, confirm] = useState("");
  const mismatch = latest && latest.id !== data.pin?.id ? latest : null;
  useEffect(() => confirm(""), [latest?.id]);
  const [type, setType] = useState<Valuation>("As-is");
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const display = usePriceDisplay();
  const [currency, setCurrency] = useState<Unit>(data.scope.unit);
  useEffect(() => dirty(Boolean(value || note)), [dirty, value, note]);
  const pin = data.pin;
  let valid = false;
  try {
    valid = decimal(value) >= 0;
  } catch {
    /* Keep the draft editable. */
  }
  async function save() {
    if (
      pin &&
      (await send({
        op: "save",
        entry: {
          kind: "item",
          id: pin.id,
          type,
          currency,
          value,
          note,
          ...(mismatch ? { confirmAgainst: confirmed } : {}),
        },
      }))
    ) {
      confirm("");
      setValue("");
      setNote("");
    }
  }
  return (
    <>
      <div className="market-line">
        <b>Pinned item</b>
        <button
          disabled={!!(value || note)}
          onClick={() => void send({ op: "pin" })}
        >
          Use latest scan
        </button>
      </div>
      {!pin ? (
        <p>Scan an item and select Use latest scan.</p>
      ) : (
        <>
          <details>
            <summary>
              <strong data-rarity={pin.rarity}>{pin.name}</strong> · Level{" "}
              {pin.level}
            </summary>
            {pin.mods.map((m, i) => (
              <div key={i}>{m}</div>
            ))}
          </details>
          {mismatch && (
            <div className="pin-warning">
              <p>
                Latest scan · {mismatch.name}.{" "}
                {mismatch.name === pin.name ? "Different item state. " : ""}
                {value || note
                  ? "Clear the draft to switch items."
                  : "Select Use latest scan to switch items."}
              </p>
              <label>
                <input
                  type="checkbox"
                  checked={confirmed === mismatch.id}
                  onChange={(e) => confirm(e.target.checked ? mismatch.id : "")}
                />{" "}
                Save to {pin.name} instead
              </label>
            </div>
          )}
          {!data.compatible ? (
            <p role="alert">
              Match the pinned item’s league ({pin.league || "unspecified"}) and
              patch ({pin.patch || "unspecified"}) in Market settings.
            </p>
          ) : (
            <>
              <label>
                Observation
                <select
                  value={type}
                  onChange={(e) => {
                    const t = types.find((t) => t === e.target.value);
                    if (t) {
                      setType(t);
                      if (t !== "As-is" && currency === "Chaos")
                        setCurrency(data.scope.unit);
                    }
                  }}
                >
                  {types.map((t) => (
                    <option key={t} value={t}>
                      {labels[t]}
                    </option>
                  ))}
                </select>
              </label>
              {type === "As-is" && (
                <small>
                  What you expect this item to sell for now. Saving an estimate
                  does not list the item.
                </small>
              )}
              <div className="market-line">
                <label>
                  Value
                  <input
                    inputMode="decimal"
                    placeholder="0.00"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                  />
                </label>
                <label>
                  Currency
                  <select
                    value={currency}
                    onChange={(e) => {
                      const u = e.target.value;
                      if (
                        isUnit(u) ||
                        u === "Chaos" ||
                        Object.hasOwn(data.units, u)
                      )
                        setCurrency(u);
                    }}
                  >
                    <option>Ex</option>
                    <option>Div</option>
                    {type === "As-is" && <option>Chaos</option>}
                    {Object.entries(data.units).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                {type === "Checked"
                  ? "Independent price evidence (match sell-now value)"
                  : type === "As-is"
                    ? "Optional note"
                    : type === "Listing" || type === "Sale"
                      ? "Comparable item and source"
                      : "Craft and expected result"}
                <input
                  maxLength={240}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
              {value && !valid && (
                <p role="alert">Enter a non-negative decimal amount.</p>
              )}
              <div className="market-line">
                <button
                  className="preview"
                  disabled={
                    !valid ||
                    (!!mismatch && confirmed !== mismatch.id) ||
                    (type !== "As-is" && !note.trim())
                  }
                  onClick={() => void save()}
                >
                  Save observation
                </button>
                <button
                  onClick={() => {
                    confirm("");
                    setValue("");
                    setNote("");
                  }}
                >
                  Clear draft
                </button>
              </div>
              <h2>Observations · {data.items.length}</h2>
              {data.items.map((r) => (
                <div key={r.id} className="quote">
                  <strong>{labels[r.type]}</strong>
                  <b>{display.format(r.original, r.currency)}</b>
                  <small>
                    {r.source} · {new Date(r.at).toLocaleString()}
                  </small>
                  {r.note && <small>{r.note}</small>}
                </div>
              ))}
            </>
          )}
        </>
      )}
    </>
  );
}
function Display({
  units,
  game,
  leagues,
  scope,
  send,
  locked,
}: {
  units: Record<string, string>;
  game: MarketData["game"];
  leagues: string[];
  scope: Scope;
  send: Send;
  locked: boolean;
}) {
  const [draft, set] = useState(scope);
  return (
    <details>
      <summary>
        Market settings · {units[scope.unit] ?? scope.unit} ·{" "}
        {scope.league || "League unset"} ·{" "}
        {game?.version || scope.patch || "Version unset"}
      </summary>
      {locked && (
        <p>Save or clear the current draft before changing markets.</p>
      )}
      <fieldset className="scope-container" disabled={locked}>
        <div className="market-scope">
          <label>
            League
            <select
              aria-label="League"
              value={draft.league}
              disabled={!leagues.length}
              onChange={(e) => set({ ...draft, league: e.target.value })}
            >
              {!leagues.includes(draft.league) && (
                <option disabled value={draft.league}>
                  {draft.league || "Load leagues from GGG"}
                </option>
              )}
              {leagues.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            Game version
            <input
              aria-label="Game version"
              maxLength={32}
              placeholder="Manual"
              readOnly={!!game}
              value={game?.version ?? draft.patch}
              onChange={(e) => set({ ...draft, patch: e.target.value })}
            />
          </label>
          <label>
            Entry unit
            <UnitSelect
              units={units}
              unit={draft.unit}
              change={(unit) => set({ ...draft, unit })}
            />
          </label>
          {(["accounting", "display"] as const).map((field) => (
            <label key={field}>
              {field === "accounting"
                ? "Accounting currency"
                : "Display currency"}
              <select
                value={draft[field] ?? ""}
                onChange={(e) => set({ ...draft, [field]: e.target.value })}
              >
                <option value="">
                  {field === "accounting" ? "Ex" : "Auto"}
                </option>
                {Object.entries(units).map(([id, label]) => (
                  <option value={id} key={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <p>
          {game
            ? "Steam build " +
              game.build +
              " · Modifier reference " +
              game.patch
            : "Build unverified. Manual patch entries cannot enable advice."}
          {!leagues.length &&
            " Load prices in Currencies to populate the league list."}
        </p>
        <button onClick={() => void send({ op: "scope", scope: draft })}>
          Apply settings
        </button>
      </fieldset>
    </details>
  );
}
// Repaint labels only. No timer or connectivity event can request prices.
function useMarketClock(data: MarketData | undefined | null) {
  const [, tick] = useState(0);
  const now = Date.now();
  useEffect(() => {
    if (!data) return;
    const provider = data.provider;
    const next = provider
      ? Math.min(...[provider.staleAt, provider.next].filter((t) => t > now))
      : Infinity;
    const timer = setTimeout(
      () => tick((n) => n + 1),
      Math.max(1, Math.min(next - Date.now(), 60000)),
    );
    return () => clearTimeout(timer);
  }, [data, now]);
  return now;
}

function Refresh({
  data,
  now,
  locked,
  send,
}: {
  data: MarketData;
  now: number;
  locked: boolean;
  send: Send;
}) {
  const { provider, feed } = data;
  const waiting = provider && now < provider.next;
  const saved = provider && (provider.count > 0 || !!provider.items);
  const stale =
    provider && (provider.legacy || provider.failed || now >= provider.staleAt);
  return (
    <div className="pool">
      <strong>GGG · {provider?.league ?? exchangeLeague}</strong>
      {provider?.leagues?.length ? (
        <>
          <label>
            Saved exchange league
            <select
              disabled={locked}
              value={feed?.league ?? ""}
              onChange={(e) =>
                void send({
                  op: "scope",
                  scope: { ...data.scope, league: e.target.value },
                })
              }
            >
              {!feed && (
                <option disabled value="">
                  Choose saved league
                </option>
              )}
              {provider.leagues.map((league) => (
                <option key={league}>{league}</option>
              ))}
            </select>
          </label>
          <p>
            {provider.items} items saved · {provider.pairs}{" "}
            {provider.pairs === 1 ? "pair" : "pairs"} in snapshot
          </p>
          <small>Switch locally. Refresh updates all public leagues.</small>
        </>
      ) : null}
      {saved ? (
        <p>
          {stale ? "Stale prices" : "Saved locally"} · {provider.count} priced
          items
          <br />
          {provider.legacy ? "Legacy poe.ninja snapshot" : "Hour ending"}{" "}
          {new Date(provider.at).toLocaleString()}
        </p>
      ) : (
        <p>Each league keeps separate prices.</p>
      )}
      {provider?.failed && (
        <p role="status">
          Refresh failed.{" "}
          {saved ? "Saved prices remain available." : "No saved prices yet."}
        </p>
      )}
      {saved && !feed ? (
        <button
          className="preview"
          disabled={locked}
          onClick={() =>
            void send({
              op: "scope",
              scope: { ...data.scope, league: provider.league, patch: "" },
            })
          }
        >
          Use saved prices
        </button>
      ) : (
        <button
          className="preview"
          disabled={locked || !!waiting}
          onClick={() => void send({ op: "exchange" })}
        >
          {feed ? "Refresh from GGG" : "Load from GGG"}
        </button>
      )}
      {locked ? (
        <small>Save or clear drafts to change prices.</small>
      ) : waiting ? (
        <small>
          Manual refresh available {new Date(provider.next).toLocaleString()}
        </small>
      ) : (
        <small>Updates only when you request them.</small>
      )}
    </div>
  );
}
const fields = [
  ["trade", "Minimum trade value", "Ex"],
  ["investment", "Maximum investment", "Ex"],
  ["profit", "Minimum expected profit", "Ex"],
  ["roi", "Minimum ROI", "%"],
  ["loss", "Maximum loss probability", "%"],
] as const;

function pricePreview(value: string, display: PriceDisplay) {
  try {
    const n = decimal(value);
    return display.amount(n, "Ex").unit === "Ex"
      ? null
      : display.format(n, "Ex");
  } catch {
    return null;
  }
}

function RiskProfiles({ data, stale }: { data: MarketData; stale: boolean }) {
  const display = usePriceDisplay();
  const [saved, setSaved] = useState<Profiles>();
  const [profile, select] = useState<Profile>("Balanced");
  const [draft, setDraft] = useState<
    Partial<Record<keyof Limits, string | null>>
  >({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    void window.savant.financial().then(
      (p) => {
        setSaved(p);
        select(p.active);
      },
      () => setError("Couldn’t load financial preferences."),
    );
  }, []);
  if (!saved) return error ? <p role="alert">{error}</p> : null;
  const dirty = Object.keys(draft).length > 0;
  const overrides = saved[profile];
  function edit(key: keyof Limits, value: string | null) {
    setDraft({ ...draft, [key]: value });
    setError("");
  }
  async function save(p: Profiles) {
    const changes = { ...overrides };
    const units = { ...p.units?.[profile] };
    try {
      for (const [key] of fields) {
        const value = draft[key];
        if (value !== undefined && key !== "roi" && key !== "loss") {
          if (value === null || !data.scope.accounting) delete units[key];
          else units[key] = data.scope.accounting;
        }
        if (value === null) delete changes[key];
        else if (value !== undefined) changes[key] = decimal(value);
      }
      if ((changes.loss ?? 0) > 100) throw Error();
    } catch {
      setError(
        "Use non-negative numbers. Loss probability must be between 0 and 100%.",
      );
      return;
    }
    setBusy(true);
    try {
      setSaved(
        await window.savant.financial({
          ...p,
          active: profile,
          units: { ...p.units, [profile]: units },
          [profile]: changes,
        }),
      );
      setDraft({});
      setError("");
    } catch {
      setError("Couldn’t save financial preferences.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset disabled={busy}>
      <div className="market-line">
        <label>
          Risk profile
          <select
            disabled={dirty}
            value={profile}
            onChange={(e) => {
              select(e.target.value as Profile);
              setError("");
            }}
          >
            {Object.keys(presets).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <small>Active · {saved.active}</small>
      </div>
      {fields.map(([key, label, unit]) => {
        const custom = draft[key] === undefined ? overrides[key] : draft[key];
        const account = data.scope.accounting || "Ex",
          source =
            custom == null ? "Ex" : (saved.units?.[profile]?.[key] ?? "Ex");
        const monetary = unit === "Ex";
        const q =
          monetary && data.ledger && draft[key] == null
            ? currencyService(data.ledger).quote(
                Number(custom ?? presets[profile][key]),
                source,
                account,
                Date.now(),
              )
            : null;
        const value =
          q && !q.trusted
            ? ""
            : String(q?.amount ?? custom ?? presets[profile][key]);
        const div =
          q && !q.trusted
            ? "Rate unavailable"
            : monetary && account === "Ex" && pricePreview(value, display);
        return (
          <div className="risk-row" key={key}>
            <label htmlFor={key}>
              {label} ({monetary ? (data.units[account] ?? account) : unit})
              {div && <small>{div}</small>}
            </label>
            <input
              id={key}
              inputMode="decimal"
              value={value}
              onChange={(e) => edit(key, e.target.value)}
            />
            <button
              aria-label={"Reset " + label}
              disabled={custom == null}
              onClick={() => edit(key, null)}
            >
              Reset
            </button>
          </div>
        );
      })}
      {stale && data.exchangeSource?.match(/^(GGG|poe\.ninja)\b/) && (
        <small>Stale prices · Using saved exchange rate</small>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="market-line">
        <button
          className="preview"
          disabled={!dirty && profile === saved.active}
          onClick={() => void save(saved)}
        >
          Save and activate
        </button>
        <button
          disabled={!dirty}
          onClick={() => {
            setDraft({});
            setError("");
          }}
        >
          Discard
        </button>
      </div>
      <p>
        {dirty
          ? "Save or discard edits before switching profiles."
          : "Reset restores one preset value. Each profile keeps its own limits."}
      </p>
    </fieldset>
  );
}

export type MarketPage = "Crafting" | "Currencies" | "Risk profiles";
export function MarketPanel({
  page,
  small,
}: {
  page: MarketPage;
  small: SmallUnit;
}) {
  const [latest, setLatest] = useState<{ id: string; name: string } | null>(
    null,
  );
  useEffect(() => window.savant.onLatest(setLatest), []);
  const [priceDirty, priceDraft] = useState(false);
  const [itemDirty, itemDraft] = useState(false);
  const item = page === "Crafting";
  const [section, choose] = useState<CraftSection>("Overview");
  const [pending, notify] = useState(false);
  const risk = page === "Risk profiles";
  const [data, setData] = useState<MarketData>();
  const now = useMarketClock(data);
  const stale = !!data?.feed && (data.feed.failed || now >= data.feed.staleAt);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function send(request: RequestMarket) {
    setError(false);
    setBusy(true);
    try {
      setData(await window.savant.market(request));
      return true;
    } catch {
      setError(true);
      return false;
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void send({ op: "pin" });
  }, []);
  return (
    <PriceContext.Provider
      value={data ? PriceDisplay.from(data, small) : new PriceDisplay()}
    >
      {item ? (
        <div className="bench-heading">
          <h1>Crafting Workbench</h1>
          <nav className="segments" aria-label="Crafting sections">
            {craftSections.map((label) => (
              <button
                key={label}
                aria-pressed={section === label}
                onClick={() => choose(label)}
              >
                {label}
                {label === "Session" && pending && (
                  <span
                    className="review-dot"
                    aria-hidden="true"
                    title="Review change"
                  />
                )}
              </button>
            ))}
          </nav>
        </div>
      ) : (
        <h1>{page}</h1>
      )}
      <div
        className={
          item ? "bench-grid" : risk ? "profile-page" : "currency-page"
        }
      >
        <div className="bench-card" hidden={item && section !== "Item prices"}>
          {error && (
            <p role="alert">
              Couldn’t update local prices. Reopen Crafting to check saved data.
            </p>
          )}
          {data && (
            <fieldset disabled={busy}>
              {item && <h2>Item prices</h2>}
              {!item && !risk && <h2>Exchange &amp; manual prices</h2>}
              <Display
                units={data.units}
                key={data.feed?.league ?? "local"}
                locked={priceDirty || itemDirty}
                scope={data.scope}
                game={data.game}
                leagues={data.provider?.leagues ?? []}
                send={send}
              />

              <div hidden={item || risk}>
                <Refresh
                  data={data}
                  now={now}
                  locked={priceDirty || itemDirty}
                  send={send}
                />
                <PriceEditor dirty={priceDraft} data={data} send={send} />
              </div>
              <div hidden={!item}>
                {stale &&
                  data.exchangeSource?.match(/^(GGG|poe\.ninja)\b/) &&
                  data.items.some(
                    (row) => row.currency !== data.scope.unit,
                  ) && (
                    <p role="status">
                      Stale prices · Converted values use the saved exchange
                      rate.
                    </p>
                  )}
                <EquipmentEditor
                  latest={latest}
                  dirty={itemDraft}
                  key={data.pin?.id}
                  data={data}
                  send={send}
                />
              </div>
              <div hidden={!risk}>
                <RiskProfiles
                  key={data.scope.accounting}
                  data={data}
                  stale={stale}
                />
              </div>
            </fieldset>
          )}
        </div>
        {data && (
          <div className="rates-pane" hidden={item || risk}>
            <PriceList active={!item && !risk} data={data} now={now} />
          </div>
        )}
        <div className="session-pane" hidden={!item}>
          <Workbench section={section} notify={notify} />
        </div>
      </div>
    </PriceContext.Provider>
  );
}
