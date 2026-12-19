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
    q = s.quote;
  const [term, search] = useState(""),
    [category, filter] = useState("All"),
    [busy, set] = useState(false),
    [now, tick] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const [from, pick] = useState(s.account);
  return (
    <>
      <Panel title="Convert currency">
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void send({
              ...base,
              op: "quote",
              amount: Number(f.get("amount")),
              from,
              to: f.get("to") as string,
            });
          }}
        >
          <div className="grid">
            <label>
              Amount
              <input
                type="number"
                step="any"
                min="0"
                required
                name="amount"
                defaultValue="1"
              />
            </label>
            <label>
              From
              <select
                required
                value={from}
                onChange={(e) => pick(e.target.value)}
              >
                <option value="" disabled>
                  Choose unit
                </option>
                <Units state={s} />
              </select>
            </label>
            <label>
              To
              <select required name="to" defaultValue={s.display}>
                <Units state={s} />
              </select>
            </label>
          </div>
          <div className="row">
            <button className="primary">Convert</button>
            {s.unresolved && (
              <span role="alert">Unsupported unit. Review Limits.</span>
            )}
          </div>
          {q && (
            <article>
              <strong>
                {q.input} {q.from} → {q.amount ?? "Unavailable"} {q.to}
              </strong>
              <p>
                {q.trusted ? "Verified" : "Manual Review"} · {q.confidence} ·{" "}
                {q.reason}
              </p>
              <small>
                {q.route.join(" → ")} · {q.source} · {date(q.at)}
              </small>
            </article>
          )}
        </form>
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
          <details>
            <summary>Currency catalogue · {s.units.length}</summary>
            <div className="grid">
              <label>
                Search
                <input value={term} onChange={(e) => search(e.target.value)} />
              </label>
              <label>
                Category
                <select onChange={(e) => filter(e.target.value)}>
                  {["All", "Favourites", "Reference units", "Other"].map(
                    (k) => (
                      <option key={k}>{k}</option>
                    ),
                  )}
                </select>
              </label>
            </div>
            {s.units.map((u) => {
              const fav = s.favourites.includes(u.id),
                ref = [s.display, s.account].includes(u.id);
              return (
                (category === "All" ||
                  (category === "Favourites"
                    ? fav
                    : category === "Other"
                      ? !ref
                      : ref)) &&
                (u.label + " " + u.id)
                  .toLowerCase()
                  .includes(term.toLowerCase()) && (
                  <article className="row between" key={u.id}>
                    <button onClick={() => pick(u.id)}>{u.label}</button>
                    <small>{u.id}</small>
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
                  </article>
                )
              );
            })}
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
