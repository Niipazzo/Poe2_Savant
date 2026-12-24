import { useState } from "react";
import type { ScreenProps } from "./main";
import { Panel } from "../../../packages/ui";
import type { Request } from "../../../packages/framework";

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
    [category, filter] = useState("All");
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
                <label>
                  {label}
                  <select
                    aria-label={label + " currency"}
                    value={i ? to : from}
                    onChange={(e) => (i ? choose : pick)(e.target.value)}
                  >
                    {!labels.has(i ? to : from) && (
                      <option value={i ? to : from} disabled>
                        Choose currency
                      </option>
                    )}
                    {categories.map((c) => (
                      <optgroup key={c} label={c}>
                        {groups.get(c)?.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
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
          <details>
            <summary>Currency catalogue · {units.length}</summary>
            <div className="currency-browser">
              <div>
                {["All", "Favourites", ...categories].map((c) => (
                  <button
                    type="button"
                    key={c}
                    aria-pressed={category === c}
                    onClick={() => filter(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div>
                <input
                  aria-label="Search currencies"
                  placeholder="Search currencies"
                  value={term}
                  onChange={(e) => search(e.target.value)}
                />
                {units
                  .filter(
                    (u) =>
                      (category === "All" ||
                        category === u.category ||
                        (category === "Favourites" &&
                          s.favourites.includes(u.id))) &&
                      (u.label + " " + u.id)
                        .toLowerCase()
                        .includes(term.toLowerCase()),
                  )
                  .map((u) => {
                    const fav = s.favourites.includes(u.id);
                    return (
                      <article className="row" key={u.id}>
                        <strong title={u.id}>{u.label}</strong>
                        <button onClick={() => pick(u.id)}>From</button>
                        <button onClick={() => choose(u.id)}>To</button>
                        {s.units.some((v) => v.id === u.id) && (
                          <button
                            aria-pressed={fav}
                            onClick={() =>
                              void send({
                                ...base,
                                op: "favourite",
                                id: u.id,
                                enabled: !fav,
                              })
                            }
                          >
                            {fav ? "Unpin" : "Favourite"}
                          </button>
                        )}
                      </article>
                    );
                  })}
              </div>
            </div>
          </details>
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
