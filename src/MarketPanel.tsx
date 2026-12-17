import { Workbench } from "./Workbench";
import { presets, type Limits, type Profile, type Profiles } from "./financial";
import { currencyPrice, convert, exchangeLeague } from "./prices";
import { useEffect, useState } from "react";
import type { MarketData } from "./market";
import {
  materials,
  parsePrices,
  types,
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
function money(n: number | null, unit: Unit) {
  return n === null
    ? "Rate missing"
    : n.toLocaleString("en-US", { maximumSignificantDigits: 9 }) + " " + unit;
}
function UnitSelect({
  unit,
  change,
}: {
  unit: Unit;
  change: (u: Unit) => void;
}) {
  return (
    <select
      value={unit}
      onChange={(e) => {
        if (isUnit(e.target.value)) change(e.target.value);
      }}
    >
      <option>Ex</option>
      <option>Div</option>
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
  const [name, setName] = useState("Divine Orb");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Unit>("Ex");
  const [paste, setPaste] = useState("");
  useEffect(() => dirty(Boolean(amount || paste)), [dirty, amount, paste]);
  const raw = bulk
    ? paste
    : [name, amount, name === "Divine Orb" ? "Ex" : currency].join(",");
  let warning = "",
    count = 0;
  if (bulk ? paste : amount) {
    try {
      count = parsePrices(raw).length;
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
              Paste name, unit price and Ex or Div. Use commas or tabs, one row
              per material without headers. Quote Divine Orb in Ex.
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
              {name === "Divine Orb" ? (
                <b>Exalted Orbs</b>
              ) : (
                <label>
                  Currency
                  <UnitSelect unit={currency} change={setCurrency} />
                </label>
              )}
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
function PriceList({ data }: { data: MarketData }) {
  const [query, filter] = useState("");
  const rows = data.rates.filter(
    (r, i, all) => all.findIndex((other) => other.name === r.name) === i,
  );
  if (data.feed)
    rows.sort(
      (a, b) =>
        Number(b.name === "Divine Orb") - Number(a.name === "Divine Orb") ||
        a.name.localeCompare(b.name),
    );

  return (
    <div className="bench-card currency-list">
      <h2>Latest prices · {data.scope.unit}</h2>
      {rows.length > 5 && (
        <label>
          Find currency
          <input
            type="search"
            value={query}
            onChange={(e) => filter(e.target.value)}
            placeholder="Orb, regal, perfect…"
          />
        </label>
      )}
      {!rows.length && (
        <p>
          No prices yet. Start with the price of one Divine Orb in Exalted Orbs.
        </p>
      )}
      {rows
        .filter(
          (r) =>
            rows.length <= 5 ||
            r.name.toLowerCase().includes(query.trim().toLowerCase()),
        )
        .map((r) => (
          <div key={r.name} className="quote">
            <strong>{r.name}</strong>
            <b>{currencyPrice(data.costs[r.name] ?? null, data.scope.unit)}</b>
            <small>
              {r.currency !== data.scope.unit &&
                currencyPrice(r.price, r.currency) + " · "}
              {r.source} · {new Date(r.at).toLocaleString()}
            </small>
          </div>
        ))}
      {data.rates.length > rows.length && (
        <details>
          <summary>Price history</summary>
          {data.rates.map((r, i) => (
            <div key={i}>
              {r.name} · {currencyPrice(r.price, r.currency)} · {r.source} ·{" "}
              {new Date(r.at).toLocaleString()}
            </div>
          ))}
        </details>
      )}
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
  const [currency, setCurrency] = useState(data.scope.unit);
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
        <h2>Pinned item</h2>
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
              <strong>{pin.name}</strong> · Level {pin.level}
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
                    if (t) setType(t);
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
                  <UnitSelect unit={currency} change={setCurrency} />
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
                  <b>{money(r.converted, data.scope.unit)}</b>
                  <small>
                    {money(r.original, r.currency)} · {r.source} ·{" "}
                    {new Date(r.at).toLocaleString()}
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
  scope,
  send,
  locked,
}: {
  scope: Scope;
  send: Send;
  locked: boolean;
}) {
  const [draft, set] = useState(scope);
  return (
    <details>
      <summary>
        Market settings · {scope.unit} · {scope.league || "League unset"} ·{" "}
        {scope.patch || "Patch unset"}
      </summary>
      {locked && (
        <p>Save or clear the current draft before changing markets.</p>
      )}
      <fieldset disabled={locked}>
        <div className="market-line">
          <label>
            League
            <input
              maxLength={64}
              value={draft.league}
              onChange={(e) => set({ ...draft, league: e.target.value })}
            />
          </label>
          <label>
            Patch
            <input
              maxLength={32}
              value={draft.patch}
              onChange={(e) => set({ ...draft, patch: e.target.value })}
            />
          </label>
          <label>
            Display
            <UnitSelect
              unit={draft.unit}
              change={(unit) => set({ ...draft, unit })}
            />
          </label>
        </div>
        <p>
          Only matching observations appear. Blank fields keep untagged data
          separate.
        </p>
        <button onClick={() => void send({ op: "scope", scope: draft })}>
          Apply settings
        </button>
      </fieldset>
    </details>
  );
}
// Repaint labels only. No timer or connectivity event can request prices.
function useMarketClock(provider: MarketData["provider"]) {
  const [, tick] = useState(0);
  const now = Date.now();
  useEffect(() => {
    if (!provider) return;
    const next = Math.min(
      ...[provider.staleAt, provider.next].filter((t) => t > now),
    );
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(
      () => tick((n) => n + 1),
      Math.max(1, Math.min(next - Date.now(), 60000)),
    );
    return () => clearTimeout(timer);
  }, [provider, now]);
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
                  scope: { ...data.scope, league: e.target.value, patch: "" },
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
          <small>
            Switch locally without a patch filter. Refresh updates all public
            leagues.
          </small>
        </>
      ) : null}
      {saved ? (
        <p>
          {stale ? "Stale prices" : "Saved locally"} · {provider.count} priced
          currencies
          <br />
          {provider.legacy ? "Legacy poe.ninja snapshot" : "Hour ending"}{" "}
          {new Date(provider.at).toLocaleString()}
        </p>
      ) : (
        <p>
          Loads this league without a patch filter. Other markets stay separate.
        </p>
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

function divPreview(value: string, rate: number | null) {
  try {
    return money(convert(decimal(value), "Ex", "Div", rate), "Div");
  } catch {
    return null;
  }
}

function RiskProfiles({ data, stale }: { data: MarketData; stale: boolean }) {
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
    try {
      for (const [key] of fields) {
        const value = draft[key];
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
        const value = String(custom ?? presets[profile][key]);
        const div =
          unit === "Ex" &&
          data.scope.unit === "Div" &&
          divPreview(value, data.exchange);
        return (
          <div className="risk-row" key={key}>
            <label htmlFor={key}>
              {label} ({unit}){div && <small>{div}</small>}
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
      {data.scope.unit === "Div" &&
        stale &&
        data.exchangeSource?.match(/^(GGG|poe\.ninja)\b/) && (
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

export type MarketPage = "Market" | "Currencies" | "Risk profiles";
export function MarketPanel({ page }: { page: MarketPage }) {
  const [latest, setLatest] = useState<{ id: string; name: string } | null>(
    null,
  );
  useEffect(() => window.savant.onLatest(setLatest), []);
  const [priceDirty, priceDraft] = useState(false);
  const [itemDirty, itemDraft] = useState(false);
  const item = page === "Market";
  const risk = page === "Risk profiles";
  const [data, setData] = useState<MarketData>();
  const now = useMarketClock(data?.provider ?? null);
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
    <>
      <h1>{item ? "Crafting Workbench" : page}</h1>
      <div
        className={
          item ? "bench-grid" : risk ? "profile-page" : "currency-page"
        }
      >
        <div className="bench-card">
          {error && (
            <p role="alert">
              Couldn’t update local prices. Reopen Market to check saved data.
            </p>
          )}
          {data && (
            <fieldset disabled={busy}>
              {item && <h2>Equipment</h2>}
              {!item && !risk && <h2>Exchange &amp; manual prices</h2>}
              <Display
                key={data.feed?.league ?? "local"}
                locked={priceDirty || itemDirty}
                scope={data.scope}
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
                <RiskProfiles data={data} stale={stale} />
              </div>
            </fieldset>
          )}
        </div>
        {data && (
          <div className="rates-pane" hidden={item || risk}>
            <PriceList data={data} />
          </div>
        )}
        <div className="session-pane" hidden={!item}>
          <Workbench />
        </div>
      </div>
    </>
  );
}
