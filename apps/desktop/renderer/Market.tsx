import { CurrencyCombo } from "./CurrencyCombo";
import { useRef, useState } from "react";
import type { ScreenProps } from "./main";
import { Panel } from "../../../packages/ui";
import type { Request } from "../../../packages/framework";

type Coin = ScreenProps["state"]["exchangeUnits"][number];
function Art({ unit }: { unit: Coin | undefined }) {
  const [failed, fail] = useState("");
  if (!unit) return null;
  const url =
    "savant-icon://local/?" +
    new URLSearchParams({ id: unit.id, label: unit.label }).toString();
  return failed === url ? (
    <span aria-hidden className="coin-fallback">
      {unit.label
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 2)}
    </span>
  ) : (
    <img
      loading="lazy"
      alt=""
      className="coin"
      src={url}
      onError={() => fail(url)}
    />
  );
}
export function Units({ state: s }: Pick<ScreenProps, "state">) {
  return (
    <>
      {s.units.map((u) => (
        <option key={u.id} value={u.id}>
          {u.label}
        </option>
      ))}
    </>
  );
}
const date = (t: number) => (t ? new Date(t).toLocaleString() : "Unknown time");
export function Market({ state: s, send }: ScreenProps) {
  const base = { version: 1, token: s.token } as const,
    units = s.exchangeUnits;
  const [busy, set] = useState(false),
    [now, tick] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const [from, pick] = useState(s.account),
    [to, choose] = useState(
      s.display !== s.account
        ? s.display
        : (units.find((u) => u.id !== s.account)?.id ?? s.account),
    );
  const [side, edit] = useState(0),
    [raw, type] = useState("1");
  const [term, search] = useState(""),
    [category, filter] = useState("Favourites");
  const [adding, manage] = useState(false),
    [query, change] = useState("");
  const trigger = useRef<HTMLButtonElement | null>(null);
  function closePicker() {
    manage(false);
    open(null);
    trigger.current?.focus();
  }
  const [picker, open] = useState<number | null>(null);
  const [source, target] = side ? [to, from] : [from, to];
  const amount = Number(raw);
  const valid =
    Number.isFinite(amount) &&
    amount > 0 &&
    [source, target].every((id) => units.some((u) => u.id === id));
  const q =
    valid &&
    s.quote?.from === source &&
    s.quote.to === target &&
    s.quote.input === amount
      ? s.quote
      : null;
  useEffect(() => {
    if (!valid) return;
    const timer = setTimeout(() => {
      void send({
        version: 1,
        op: "quote",
        token: s.token,
        from: source,
        to: target,
        amount,
      });
    }, 150);
    return () => clearTimeout(timer);
  }, [valid, amount, source, target, s.token]);
  const labels = new Map(units.map((u) => [u.id, u.label]));
  const groups = new Map<string, typeof units>();
  for (const u of units) {
    const list = groups.get(u.category) ?? [];
    list.push(u);
    groups.set(u.category, list);
  }
  const categories = [...groups.keys()];
  const group =
    groups.has(category) || category === "Favourites"
      ? category
      : categories[0];
  const visible = units.filter((u) =>
    term.trim()
      ? (u.label + " " + u.id).toLowerCase().includes(term.trim().toLowerCase())
      : group === "Favourites"
        ? s.favourites.includes(u.id)
        : u.category === group,
  );
  const format = (v: number) => Number(v.toPrecision(8)).toString();
  return (
    <>
      <Panel title="Convert currency">
        {s.knowledge.blocked && (
          <p role="status">
            Game knowledge unverified · Exchange rates do not verify crafting
            advice.
          </p>
        )}
        <div className="stack">
          <div className="converter">
            {["From", "To"].map((label, i) => (
              <div key={label} className="currency-side">
                <div>
                  <small>{label}</small>
                  <button
                    className="coin-select"
                    aria-label={label + " currency"}
                    aria-expanded={picker === i}
                    onClick={(e) => {
                      trigger.current = e.currentTarget;
                      filter("Favourites");
                      open(picker === i ? null : i);
                      search("");
                    }}
                  >
                    <Art unit={units.find((u) => u.id === (i ? to : from))} />
                    <span>
                      {labels.get(i ? to : from) ?? "Choose currency"}
                    </span>
                    <span aria-hidden>⌄</span>
                  </button>
                </div>
                <input
                  aria-label={label + " amount"}
                  type="number"
                  step="any"
                  min="0"
                  placeholder="—"
                  value={
                    i === side ? raw : q?.amount != null ? format(q.amount) : ""
                  }
                  onChange={(e) => {
                    edit(i);
                    type(e.target.value);
                  }}
                />
              </div>
            ))}
          </div>
          <div className="row between">
            <strong>
              {q?.ratio != null
                ? `1 ${labels.get(source)} = ${format(q.ratio)} ${labels.get(target)}`
                : valid
                  ? "Rate unavailable · Refresh exchange or enter manual rates"
                  : "Choose currencies and enter a positive amount"}
            </strong>
            {q && (
              <small>
                {q.trusted ? "Verified" : "Manual Review"} ·{" "}
                {q.reason || q.confidence} · {q.source} · {date(q.at)}
              </small>
            )}
          </div>
          {q && q.route.length > 2 && (
            <small>
              {q.route.map((id) => labels.get(id) ?? id).join(" → ")}
            </small>
          )}
          {s.unresolved && (
            <span role="alert">Unsupported unit. Review Limits.</span>
          )}
          {picker !== null && (
            <div
              className="chooser"
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  closePicker();
                }
              }}
            >
              <div className="row between">
                <strong>
                  {picker ? "To" : "From"} · {term ? "Search" : group} ·{" "}
                  {visible.length}
                </strong>
                <input
                  aria-label="Search currencies"
                  placeholder="Search all currencies"
                  value={term}
                  onChange={(e) => {
                    manage(false);
                    search(e.target.value);
                  }}
                />
                <button
                  aria-label="Close currency picker"
                  onClick={closePicker}
                >
                  Close
                </button>
              </div>
              {adding && !term && group === "Favourites" && (
                <div className="favourite-editor">
                  <CurrencyCombo
                    label="Add or remove favourite"
                    units={units}
                    query={query}
                    type={change}
                    favourites={s.favourites}
                    chooseId={(id) => {
                      void send({
                        ...base,
                        op: "favourite",
                        id,
                        enabled: !s.favourites.includes(id),
                      }).then((ok) => {
                        if (ok) manage(false);
                      });
                    }}
                  />
                  <button onClick={() => manage(false)}>Cancel</button>
                </div>
              )}
              <div className="currency-browser">
                <div>
                  {["Favourites", ...categories].map((c) => (
                    <button
                      key={c}
                      aria-label={c}
                      aria-pressed={!term && group === c}
                      onClick={() => {
                        manage(false);
                        filter(c);
                        search("");
                      }}
                    >
                      {c === "Favourites" ? (
                        <span className="coin-fallback" aria-hidden>
                          ★
                        </span>
                      ) : (
                        <Art unit={groups.get(c)?.[0]} />
                      )}{" "}
                      {c}
                    </button>
                  ))}
                </div>
                <div key={group + ":" + term} className="coin-grid">
                  {!term && group === "Favourites" && (
                    <button
                      className="coin-pick add-coin"
                      title="Manage favourites"
                      aria-label="Manage favourites"
                      aria-expanded={adding}
                      onClick={() => {
                        change("");
                        manage(!adding);
                      }}
                    >
                      +
                    </button>
                  )}
                  {!visible.length && (
                    <p style={{ gridColumn: "1 / -1" }}>
                      {term
                        ? "No matching currencies."
                        : "Use + to add a currency."}
                    </p>
                  )}
                  {visible.map((u) => {
                    return (
                      <div key={u.id} className="coin-card">
                        <button
                          className="coin-pick"
                          title={u.label}
                          aria-label={"Select " + u.label}
                          aria-pressed={u.id === (picker ? to : from)}
                          onClick={() => {
                            (picker ? choose : pick)(u.id);
                            closePicker();
                            search("");
                          }}
                        >
                          <Art unit={u} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </Panel>
      <Panel title="Sale valuation">
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            const fee = Number(new FormData(e.currentTarget).get("fee")) / 100;
            void send({
              ...base,
              op: "valuation",
              policy: fee ? "net" : "gross",
              fee,
            });
          }}
        >
          <label>
            Assumed sale costs (%)
            <input
              type="number"
              step="any"
              min="0"
              max="99.99"
              name="fee"
              required
              defaultValue={s.fee * 100}
            />
          </label>
          <button>Apply for this run</button>
          <small>
            {s.valuation === "gross" ? "Gross sales" : "Net proceeds"} ·
            original observations stay unchanged
          </small>
        </form>
      </Panel>
      <Panel title="Exchange and local rates">
        <div className="stack">
          <div className="row">
            <button
              disabled={busy || !!(s.feed && s.feed.next > now)}
              onClick={() => {
                set(true);
                void send({ ...base, op: "refresh" }).finally(() => set(false));
              }}
            >
              {busy ? "Refreshing…" : "Refresh exchange"}
            </button>
            <small>
              {s.feed
                ? s.feed.failed
                  ? "Refresh failed · Using local data"
                  : date(s.feed.at)
                : "Local data only"}{" "}
              {s.feed && s.feed.next > now && " · Retry " + date(s.feed.next)}
            </small>
          </div>
          {s.leagues.length > 0 && (
            <label>
              League
              <select
                value={s.knowledge.league}
                onChange={(e) =>
                  void send({ ...base, op: "league", league: e.target.value })
                }
              >
                {s.leagues.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
          )}
          <details>
            <summary>Enter manual rates</summary>
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                void send({
                  ...base,
                  op: "rates",
                  raw: new FormData(e.currentTarget).get("raw") as string,
                });
              }}
            >
              <label>
                One rate per line · currency, amount, reference currency
                <textarea required name="raw" />
              </label>
              <button>Save rates</button>
            </form>
          </details>
        </div>
      </Panel>
      <Panel title="Item evidence">
        {s.result ? (
          <Evidence key={s.token} state={s} send={send} />
        ) : (
          <p>Inspect equipment to record a price or sale.</p>
        )}
      </Panel>
    </>
  );
}
import { useEffect } from "react";
function Evidence({ state: s, send }: ScreenProps) {
  const [prior, correct] = useState<(typeof s.observations)[number]>(),
    [key] = useState(() => crypto.randomUUID());
  return (
    <div className="stack">
      <strong>
        {s.result?.name} · {s.result?.verdict}
      </strong>
      <p>
        Comparable asks ·{" "}
        {s.asks
          ? s.asks.count +
            " listings, median " +
            s.asks.median +
            " " +
            s.account +
            " · oldest " +
            date(s.asks.oldest)
          : "None available"}
      </p>
      <form
        className="stack"
        key={prior?.id}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void send({
            version: 1,
            token: s.token,
            op: "record",
            key,
            purpose: (prior?.purpose || f.get("purpose")) as Extract<
              Request,
              { op: "record" }
            >["purpose"],
            currency: f.get("currency") as string,
            value: Number(f.get("value")),
            note: f.get("note") as string,
            ...(prior ? { corrects: prior.id } : {}),
          });
        }}
      >
        <div className="grid">
          <label>
            Evidence
            <select
              disabled={!!prior}
              defaultValue={prior?.purpose}
              name="purpose"
            >
              {["As-is", "Sale", "Listing", "Hit", "Miss", "Checked"].map(
                (x) => (
                  <option key={x}>{x}</option>
                ),
              )}
            </select>
          </label>
          <label>
            Price
            <input
              name="value"
              required
              type="number"
              min="0"
              step="any"
              defaultValue={prior?.amount}
            />
          </label>
          <label>
            Currency
            <select name="currency" defaultValue={prior?.currency || s.account}>
              <Units state={s} />
            </select>
          </label>
        </div>
        <label>
          Source or correction reason · omit player details
          <input name="note" required maxLength={240} />
        </label>
        <div className="row">
          <button className="primary">
            {prior ? "Save correction" : "Record evidence"}
          </button>
          {prior && (
            <button type="button" onClick={() => correct(undefined)}>
              Cancel
            </button>
          )}
        </div>
      </form>
      {s.observations.map((x) => (
        <article key={x.id} className="row between">
          <div>
            {x.purpose} · {x.amount} {x.currency} {x.corrects && " · Corrected"}
            <p>
              {x.note} · {date(x.at)}
            </p>
          </div>
          <button onClick={() => correct(x)}>Correct</button>
        </article>
      ))}
    </div>
  );
}
