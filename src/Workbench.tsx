import { Outcome } from "./Outcome";
import { PoolDetails } from "./PoolDetails";
import { useEffect, useState } from "react";
import {
  balance,
  resetReason,
  compatible,
  same,
  suggest,
  type BenchState,
  type Operation,
  type Session,
  type Snapshot,
} from "./sessions";
import { decimal, materials } from "./prices";
type Send = (cmd: Operation) => void;
const ex = (n: number | null) =>
  n === null ? "Unknown" : Number(n.toPrecision(7)) + " Ex";
function Item({ snap }: { snap: Snapshot }) {
  return (
    <div className="scan">
      <strong data-rarity={snap.item.rarity}>{snap.item.name}</strong>
      <small>
        {snap.item.rarity} · iLvl {snap.item.level}
        {snap.item.rarity === "Rare" && " · " + snap.item.base}
        {snap.value !== null && " · " + ex(snap.value)}
      </small>
      {snap.item.mods.map((m, i) => (
        <div key={i}>{m.text}</div>
      ))}
    </div>
  );
}
function cost(text: string) {
  try {
    return text.trim() ? decimal(text) : null;
  } catch {
    return NaN;
  }
}
function Pending({
  s,
  data,
  send,
}: {
  s: Session;
  data: BenchState;
  send: Send;
}) {
  const p = s.pending!;
  const guess = suggest(s);
  const [currency, set] = useState(guess?.currency ?? "");
  const [quantity, count] = useState("1");
  const [edited, edit] = useState<string>();
  const [confirm, ack] = useState(false);
  const [reason, note] = useState("");
  const [gap, skip] = useState(false);
  const match = compatible(s.current, p);
  const rate = p.costs[currency];
  const units = Number(quantity);
  const amount =
    edited ??
    (!gap && rate && Number.isSafeInteger(units)
      ? String(Number((rate * units).toFixed(8)))
      : "");
  const total = cost(amount);
  const ok = !!guess && guess.currency === currency && units === 1;
  return (
    <div className="pending">
      <h3>Review change</h3>
      {data.latest && !same(p, data.latest) && (
        <p role="status">
          A newer scan is available. This review still shows the earlier pair.
        </p>
      )}
      <div className="pair">
        <div>
          <small>Before</small>
          <Item snap={s.current} />
        </div>
        <div>
          <small>After</small>
          <Item snap={p} />
        </div>
      </div>
      {!match ? (
        <p>
          Different base, level, input source or market. The original session is
          unchanged.
        </p>
      ) : (
        <>
          <p>
            {guess
              ? "Likely step · " + guess.currency + " · " + guess.outcome
              : "Sequence uncertain. Check the item and account for skipped actions."}
          </p>
          <button
            aria-pressed={gap}
            onClick={() => {
              skip(!gap);
              edit(undefined);
              ack(false);
            }}
          >
            {gap ? "Return to single action" : "Reconcile missing steps"}
          </button>
          {gap ? (
            <label>
              Missing actions and identity evidence
              <input
                value={reason}
                maxLength={240}
                onChange={(e) => note(e.target.value)}
              />
            </label>
          ) : (
            <div className="action-inputs">
              <label>
                Actual currency
                <select
                  value={currency}
                  onChange={(e) => {
                    set(e.target.value);
                    edit(undefined);
                    ack(false);
                  }}
                >
                  <option value="">Select a currency</option>
                  {[...materials, "Exalted Orb", "Other / unknown"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                Quantity
                <input
                  value={quantity}
                  onChange={(e) => {
                    count(e.target.value);
                    edit(undefined);
                    ack(false);
                  }}
                />
              </label>
            </div>
          )}
          <label>
            Total cost (Ex)
            <input
              value={amount}
              placeholder="Unknown"
              onChange={(e) => edit(e.target.value)}
            />
          </label>
          <small>
            {total === null
              ? "Budget unknown until corrected."
              : edited === undefined && rate && !gap
                ? p.stale ||
                  p.staleCosts.includes(currency) ||
                  Date.now() - p.at >= 3600000
                  ? "Stale quote. Check the total."
                  : "Suggested from saved prices. Check the total."
                : "Enter the actual total. Blank means unknown."}
          </small>
          {(!ok || gap) && (
            <label>
              <input
                type="checkbox"
                checked={confirm}
                onChange={(e) => ack(e.target.checked)}
              />{" "}
              I verified this is the same item and checked the actions
            </label>
          )}
          <button
            className="preview"
            disabled={
              Number.isNaN(total) ||
              (gap
                ? !confirm || !reason.trim()
                : !currency ||
                  !Number.isSafeInteger(units) ||
                  units < 1 ||
                  (!ok && !confirm))
            }
            onClick={() =>
              send(
                gap
                  ? { op: "gap", reason, cost: total }
                  : {
                      op: "confirm",
                      currency,
                      quantity: units,
                      cost: total,
                      explicit: confirm,
                    },
              )
            }
          >
            {gap ? "Record gap and resume" : "Confirm craft"}
          </button>
        </>
      )}
      <button onClick={() => send({ op: "ignore" })}>Ignore this scan</button>
    </div>
  );
}
function History({ s, send }: { s: Session; send: Send }) {
  const [step, set] = useState(0);
  const [value, edit] = useState("");
  return (
    <>
      <h3>History · {s.events.length}</h3>
      {[...s.events].reverse().map((e) => (
        <div key={e.id} className="event">
          <strong>
            #{e.step} ·{" "}
            {e.currency
              ? e.quantity + " × " + e.currency
              : e.corrects
                ? "Correction to #" + e.corrects
                : e.kind}
          </strong>
          <small>
            {new Date(e.at).toLocaleString()} · {e.reason ?? e.outcome}
            {e.deviation ? " · deviation" : ""}
            {e.kind !== "stop" ? " · " + ex(e.cost) : ""}
          </small>
          {!s.closed &&
            (e.kind === "attempt" || e.kind === "gap") &&
            (step === e.step ? (
              <div className="market-line">
                <label>
                  Corrected total (Ex)
                  <input value={value} onChange={(x) => edit(x.target.value)} />
                </label>
                <button
                  disabled={!value.trim() || Number.isNaN(cost(value))}
                  onClick={() => {
                    send({ op: "correct", step, cost: cost(value)! });
                    set(0);
                  }}
                >
                  Apply cost
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  set(e.step);
                  edit("");
                }}
              >
                Correct cost
              </button>
            ))}
          <details>
            <summary>Evidence</summary>
            <pre>{JSON.stringify(e, null, 2)}</pre>
          </details>
        </div>
      ))}
    </>
  );
}
function SessionPanel({ data, send }: { data: BenchState; send: Send }) {
  const s = data.session;
  const [reason, note] = useState("");
  const [reset, askReset] = useState(false);
  const totals = s && balance(s);
  const separate = s && data.latest && !compatible(s.current, data.latest);
  return (
    <div className="bench-card">
      <h2>Crafting session</h2>
      {(!s || s.closed) && (
        <>
          <button
            className="preview"
            disabled={!data.latest}
            onClick={() => send({ op: "start" })}
          >
            Start session
          </button>
        </>
      )}
      {s?.closed === resetReason && (
        <p role="status">Session archived. Confirmed history was saved.</p>
      )}
      {s && !s.closed && (
        <>
          <h3>
            Tracking ·{" "}
            <span data-rarity={s.current.item.rarity}>
              {s.current.item.name}
            </span>
          </h3>
          {separate && (
            <p role="status">
              Latest scan is separate. This craft has not changed.
            </p>
          )}
          {reset ? (
            <>
              <p>
                Archive this craft and discard any unconfirmed change? Confirmed
                steps and costs stay saved.
              </p>
              <button onClick={() => send({ op: "reset" })}>
                Confirm reset
              </button>{" "}
              <button onClick={() => askReset(false)}>Cancel</button>
            </>
          ) : (
            <button onClick={() => askReset(true)}>Reset craft</button>
          )}
        </>
      )}
      {s && totals && s.closed !== resetReason && (
        <>
          <div className="totals">
            <span>
              Budget<b>{ex(s.initial.policy.investment)}</b>
            </span>
            <span>
              Spent · known<b>{ex(totals.spent)}</b>
            </span>
            <span>
              Remaining<b>{ex(totals.remaining)}</b>
            </span>
          </div>
          <details>
            <summary>
              Starting item ·{" "}
              <span data-rarity={s.initial.item.rarity}>
                {s.initial.item.name}
              </span>{" "}
              ·{" "}
              {s.initial.value === null
                ? "No starting price"
                : "Starting price " + ex(s.initial.value)}
            </summary>
            <Item snap={s.initial} />
          </details>
          {s.closed ? (
            <p>Closed · {s.closed}</p>
          ) : s.pending ? (
            <Pending key={s.pending.at} s={s} data={data} send={send} />
          ) : (
            <>
              {(!data.latest || !same(s.current, data.latest)) && (
                <Item snap={s.current} />
              )}
              {data.latest && !separate && !same(s.current, data.latest) && (
                <button onClick={() => send({ op: "review" })}>
                  Review latest scan
                </button>
              )}
              <p>
                Apply one craft manually, then scan again. Only confirmed
                actions count.
              </p>
              <details>
                <summary>Finish session</summary>
                <label>
                  Stop reason or disposition
                  <input
                    value={reason}
                    maxLength={240}
                    onChange={(e) => note(e.target.value)}
                  />
                </label>
                <button
                  disabled={!reason.trim()}
                  onClick={() => send({ op: "stop", reason })}
                >
                  Close session
                </button>
              </details>
            </>
          )}
          <History s={s} send={send} />
        </>
      )}
    </div>
  );
}
function Upgrades({ snap }: { snap: Snapshot }) {
  const { upgrades, context } = snap.guide;
  if (!upgrades?.length) return null;
  return (
    <div className="upgrade-options">
      <h3>Magic → Rare{context.preview ? " · Preview" : ""}</h3>
      {upgrades.map(({ name, effect }) => {
        const price = snap.costs[name];
        return (
          <div key={name}>
            <span>
              {name}
              <small>{effect}</small>
            </span>
            <b>
              {price == null ? "—" : ex(price)}
              {price != null && snap.staleCosts.includes(name) ? " *" : ""}
            </b>
          </div>
        );
      })}
      <small>
        {upgrades.length > 1
          ? "Essences target Life. Check compatibility in game. "
          : "A compatible essence can target a different modifier. Check its class and conflicts. "}
        {snap.staleCosts.some((n) => upgrades.some((u) => u.name === n))
          ? "* Stale price. "
          : ""}
        {context.preview ? "Confirm patch and league." : ""}
      </small>
    </div>
  );
}
export function Workbench() {
  const [data, update] = useState<BenchState>();
  const [text, set] = useState("");
  const [error, fail] = useState("");
  const [busy, lock] = useState(false);
  useEffect(() => {
    let active = true;
    const off = window.savant.onBench(update);
    void window.savant.bench().then(
      (s) => {
        if (active) update((old) => old ?? s);
      },
      () => fail("Session unavailable."),
    );
    return () => {
      active = false;
      off();
    };
  }, []);
  function send(cmd: Operation | { op: "paste"; text: string }) {
    if (!data || busy) return;
    lock(true);
    fail("");
    void window.savant
      .change(data, cmd)
      .then(
        () => {
          if (cmd.op === "paste") set("");
        },
        () =>
          fail(
            cmd.op === "paste"
              ? "Paste a complete English equipment copy."
              : "Check the current scan, action and cost. No change confirmed.",
          ),
      )
      .finally(() => lock(false));
  }
  const snap = data?.latest;
  return (
    <>
      <fieldset className="bench-card inspection-card" disabled={busy}>
        <h2>Latest inspection</h2>
        {error && <p role="alert">{error}</p>}
        {snap ? (
          <>
            <Item snap={snap} />
            {snap.source === "paste" && <small>Pasted test item</small>}
            <Upgrades snap={snap} />
            {data?.rollView && (
              <Outcome
                key={"outcome:" + snap.item.itemText}
                snap={snap}
                view={data.rollView}
              />
            )}
            {data?.rollView && (
              <PoolDetails
                pool={data.rollView}
                bench
                key={snap.item.itemText}
              />
            )}
            {snap.guide.reason !== snap.decision.reason && (
              <p>{snap.guide.reason}</p>
            )}
            <div className="verdict" data-verdict={snap.decision.verdict}>
              <strong>{snap.decision.verdict}</strong> {snap.decision.reason}
            </div>
          </>
        ) : (
          <p>Hover equipment and press Alt+2, or paste an item below.</p>
        )}
        <details>
          <summary>Paste equipment</summary>
          <label>
            Paste item text
            <textarea
              rows={4}
              value={text}
              maxLength={32768}
              placeholder="Item Class: Boots"
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <button
            disabled={!text.trim()}
            onClick={() => send({ op: "paste", text })}
          >
            Inspect pasted item
          </button>
        </details>
        <details>
          <summary>Diagnostics</summary>
          <small>
            {snap?.scope.league} {data?.gameVersion || snap?.scope.patch}{" "}
            {data?.stale ? "Stale prices" : ""}
          </small>
          <pre>{data?.report || "Waiting for a scan"}</pre>
        </details>
      </fieldset>
      <fieldset disabled={busy}>
        {data && (
          <SessionPanel key={data.session?.id} data={data} send={send} />
        )}
      </fieldset>
    </>
  );
}
