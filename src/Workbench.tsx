import { displayCurrency } from "./identities";
import { coversInputs } from "./currencyService";
import { PriceDisplay } from "./priceDisplay";
import { sameScope as sameGame } from "./gameContext";
import { ReturnPanel, type Draft } from "./ReturnPanel";
import { observations } from "./craftEvidence";
import { Simulation, type Target } from "./RouteExplorer";
import { usePriceDisplay } from "./PriceContext";
import { NextCraft } from "./NextStep";
import { Methods } from "./Advice";
import { Outcome } from "./Outcome";
import { modifierLabel } from "./modifierLabel";
import { PoolDetails } from "./PoolDetails";
import { useEffect, useMemo, useState } from "react";
import {
  revealSide,
  echoName,
  currencies,
  sessionTotal,
  stepChanges,
  estimatedSpend,
  recordedCosts,
  effectiveSteps,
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
import { decimal } from "./prices";
type Send = (cmd: Operation) => void;

function Item({
  snap,
  compact = false,
}: {
  snap: Snapshot;
  compact?: boolean;
}) {
  const display = historical(snap.scope.accounting, usePriceDisplay());
  return (
    <div className="scan">
      <strong data-rarity={snap.item.rarity}>{snap.item.name}</strong>
      <small>
        {snap.item.rarity} · iLvl {snap.item.level}
        {snap.item.rarity === "Rare" && " · " + snap.item.base}
        {compact && snap.source === "paste" && " · Pasted"}
        {snap.value !== null && " · " + display.format(snap.value)}
      </small>
      {snap.item.mods.map((m, i) => (
        <div key={i} className={compact ? "affix-line" : undefined}>
          {compact && (
            <span>
              {m.evidence?.startsWith("{ Desecrated ") ? "Desecrated" : m.type}
              {m.tier ? " · T" + m.tier : ""}
            </span>
          )}
          {compact ? m.text.replace(/\([-+.\d–—% ]+\)/g, "") : m.text}
        </div>
      ))}
    </div>
  );
}
function sameScope(a: import("./prices").Scope, b: import("./prices").Scope) {
  return sameGame(a, b) && (a.accounting || "Ex") === (b.accounting || "Ex");
}
function historical(unit: string | undefined, display: PriceDisplay) {
  return {
    format: (n: number | null) =>
      new PriceDisplay().format(
        n,
        unit ? (display.rates.factors?.[unit]?.label ?? unit) : "Ex",
      ),
  };
}
function cost(text: string) {
  try {
    return text.trim() ? decimal(text) : null;
  } catch {
    return NaN;
  }
}
function CurrencyField({
  data,
  unavailable,
  onChange,
  full,
}: {
  data: BenchState;
  unavailable: readonly string[];
  onChange: (name: string) => void;
  full: boolean;
}) {
  const [value, query] = useState("");
  const [open, show] = useState(false);
  const [active, focus] = useState(0);

  const filtered = [
    ...new Set([...currencies, ...(data.resources ?? []).map((r) => r.name)]),
  ].filter(
    (n) =>
      !unavailable.includes(n) &&
      value
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .every((w) => displayCurrency(data, n).toLowerCase().includes(w)),
  );
  function select(n: string) {
    onChange(n);
    query("");
    show(false);
    focus(0);
  }
  return (
    <div className="currency-entry">
      <label>
        Actual currency
        <input
          value={value}
          placeholder={
            full
              ? "Remove a currency to add another"
              : "Type to find a currency"
          }
          disabled={full}
          autoComplete="off"
          onFocus={(e) => {
            e.target.select();
            show(true);
            focus(0);
          }}
          onClick={() => show(true)}
          onBlur={() => show(false)}
          onChange={(e) => {
            query(e.target.value);
            show(true);
            focus(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              show(false);
            }
            if (e.key === "Enter" && open && filtered[active]) {
              e.preventDefault();
              select(filtered[active]);
            }
            if (["ArrowDown", "ArrowUp"].includes(e.key)) {
              e.preventDefault();
              show(true);
              const i = Math.max(
                0,
                Math.min(
                  filtered.length - 1,
                  active + (e.key === "ArrowDown" ? 1 : -1),
                ),
              );
              focus(i);
              e.currentTarget.parentElement?.nextElementSibling?.children[
                i
              ]?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
      </label>
      {open && (
        <div>
          {filtered.length
            ? filtered.map((n, i) => (
                <button
                  type="button"
                  className={i === active ? "highlight" : ""}
                  key={n}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => select(n)}
                >
                  {displayCurrency(data, n)}
                </button>
              ))
            : "No matching currency"}
        </div>
      )}
    </div>
  );
}
function Pending({
  original,
  s,
  data,
  send,
}: {
  original?: Session["events"][number];
  s: Session;
  data: BenchState;
  send: Send;
}) {
  const p = s.pending!;
  const guess = original ? null : suggest(s, data.contextKey);
  const side = revealSide(s);
  const [mode, choose] = useState<"free" | "echo" | "other" | null>(
    original
      ? original.outcome === "revealed"
        ? original.currency
          ? "echo"
          : "free"
        : "other"
      : null,
  );
  const reveal = !!side && mode !== "other";
  const [tags, setTags] = useState(() =>
    original
      ? original.currency
        ? [
            { name: original.currency, qty: String(original.quantity) },
            ...(original.additional ?? []).map((name, i) => ({
              name,
              qty: String(original.additionalQuantities?.[i] ?? 1),
            })),
          ]
        : []
      : guess
        ? [{ name: guess.currency, qty: "1" }]
        : [],
  );
  const [edited, edit] = useState<string | undefined>(
    original ? String(original.cost ?? "") : undefined,
  );
  const [confirm, ack] = useState(false);
  const [reason, note] = useState(
    original?.kind === "gap" ? (original.reason ?? "") : "",
  );
  const [gap, skip] = useState(original?.kind === "gap");
  const match = compatible(s.current, p);
  const names = tags.map((t) => t.name);
  const currency = names[0] ?? "";
  const extra = names.slice(1);
  const quantities = tags.map((t) => Number(t.qty));
  const units = quantities[0] ?? 0;
  const valid =
    units > 0 &&
    quantities.every((q) => Number.isSafeInteger(q) && q > 0 && q <= 100000);
  const prices = usePriceDisplay();
  const unit = p.scope.accounting;
  const labelUnit = unit ? (prices.rates.factors?.[unit]?.label ?? unit) : "Ex";
  const scoped = !data.rateScope || sameScope(p.scope, data.rateScope);
  const hint =
    valid && scoped
      ? sessionTotal(
          names,
          units,
          { ...data.indicative, ...data.costs },
          quantities.slice(1),
        )
      : null;
  const rate =
    valid && scoped && coversInputs(data.conversions, names, quantities)
      ? sessionTotal(names, units, data.costs, quantities.slice(1))
      : null;
  function change(next: typeof tags) {
    setTags(next);
    edit(undefined);
    ack(false);
  }

  const amount =
    edited ??
    (!original && !gap && hint && Number.isSafeInteger(units)
      ? hint.toFixed(10).replace(/\.?0+$/, "")
      : "");
  const total = cost(amount);
  const estimated =
    edited === undefined
      ? !gap &&
        !!hint &&
        (!rate ||
          data.stale ||
          p.stale ||
          names.some((n) => (data.rateWarnings ?? p.staleCosts).includes(n)) ||
          Date.now() - p.at >= 3600000)
      : !!original?.estimated && edited === String(original.cost);
  const ok =
    !extra.length && !!guess && guess.currency === currency && units === 1;
  return (
    <div className="pending">
      <h3>{original ? "Edit step #" + original.step : "Review change"}</h3>
      {!original && data.latest && !same(p, data.latest) && (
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
          {side && (
            <>
              <h4>Reveal desecrated {side.toLowerCase()}</h4>
              <div className="reveal-choices">
                {(["free", "echo", "other"] as const)
                  .filter(
                    (x) =>
                      x !== "echo" || !data.unavailable?.includes(echoName),
                  )
                  .map((x) => (
                    <button
                      key={x}
                      aria-pressed={mode === x}
                      onClick={() => {
                        choose(x);
                        skip(false);
                        change(
                          x === "echo" ? [{ name: echoName, qty: "1" }] : [],
                        );
                      }}
                    >
                      {x === "free"
                        ? "Free · 0 " + labelUnit + ""
                        : x === "echo"
                          ? echoName
                          : "Other action"}
                    </button>
                  ))}
              </div>
            </>
          )}
          {!reveal && (
            <>
              {!original && (
                <p>
                  {guess
                    ? "Likely step · " + guess.currency + " · " + guess.outcome
                    : "Sequence uncertain. Check the item and account for skipped actions."}
                </p>
              )}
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
                  <CurrencyField
                    data={data}
                    unavailable={data.unavailable ?? []}
                    full={tags.length >= 9}
                    onChange={(name) =>
                      change(
                        names.includes(name)
                          ? tags.map((t) =>
                              t.name === name
                                ? { name, qty: String(Number(t.qty) + 1) }
                                : t,
                            )
                          : [...tags, { name, qty: "1" }],
                      )
                    }
                  />
                  <div className="currency-tags">
                    {tags.map(({ name, qty }) => (
                      <span key={name}>
                        {displayCurrency(data, name)} ×
                        <input
                          aria-label={"Quantity of " + name}
                          inputMode="numeric"
                          value={qty}
                          size={Math.max(1, qty.length)}
                          onChange={(e) => {
                            const v = e.target.value;
                            if (/^\d{0,6}$/.test(v) && Number(v) <= 100000)
                              change(
                                tags.map((t) =>
                                  t.name === name ? { name, qty: v } : t,
                                ),
                              );
                          }}
                        />
                        <button
                          type="button"
                          aria-label={"Remove " + name}
                          onClick={() =>
                            change(tags.filter((t) => t.name !== name))
                          }
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
          {(!reveal || mode === "echo") && (
            <>
              <label>
                Total cost ({labelUnit}){" "}
                {estimated && <span aria-hidden="true">≈</span>}
                <input
                  value={amount}
                  placeholder="Unknown"
                  onChange={(e) => edit(e.target.value)}
                />
              </label>
              <small>
                {original
                  ? "Enter the actual historical total or leave blank for unknown. Changing inputs clears the old cost."
                  : total === null
                    ? "Budget unknown until corrected."
                    : estimated
                      ? "≈ Uncertain or stale cached price. Enter a total to override."
                      : edited === undefined && rate && !gap
                        ? "Suggested from saved prices. Check the total."
                        : "Enter the actual total. Blank means unknown."}
              </small>
            </>
          )}
          {(reveal || !ok || gap) && (!reveal || mode !== null) && (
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
              reveal
                ? !mode || !confirm || (mode === "echo" && Number.isNaN(total))
                : Number.isNaN(total) ||
                  (gap
                    ? !confirm || !reason.trim()
                    : names.some(
                        (n) =>
                          !currencies.includes(n) &&
                          !data.resources?.some((r) => r.name === n),
                      ) ||
                      !valid ||
                      (!ok && !confirm))
            }
            onClick={() =>
              send(
                reveal
                  ? {
                      op: "reveal",
                      echo: mode === "echo",
                      cost: mode === "free" ? 0 : total,
                      estimated,
                    }
                  : gap
                    ? { op: "gap", reason, cost: total }
                    : {
                        op: "confirm",
                        currency,
                        additional: extra,
                        additionalQuantities: quantities.slice(1),
                        quantity: units,
                        cost: total,
                        explicit: confirm,
                        estimated,
                      },
              )
            }
          >
            {original
              ? "Save changes"
              : reveal
                ? "Confirm reveal"
                : gap
                  ? "Record gap and resume"
                  : "Confirm craft"}
          </button>
        </>
      )}
      <button onClick={() => send({ op: "ignore" })}>
        {original ? "Cancel" : "Ignore this scan"}
      </button>
    </div>
  );
}
function History({
  s,
  send,
  data,
}: {
  s: Session;
  send: Send;
  data: BenchState;
}) {
  const recorded = recordedCosts(s);
  const sampleCount = useMemo(() => observations(s).length, [s]);
  const [editing, openEditor] = useState(0);
  const steps = effectiveSteps(s);
  const market = data.rateScope ?? data.latest?.scope;
  const rates =
    market && sameScope(market, s.current.scope)
      ? { ...data.indicative, ...data.costs }
      : {};

  const currentDisplay = usePriceDisplay();
  const display = historical(s.initial.scope.accounting, currentDisplay);
  const [step, set] = useState(0);
  const [value, edit] = useState("");
  return (
    <>
      <h3>History · {steps.length}</h3>
      <details>
        <summary>Roll evidence</summary>
        <small>
          {sampleCount} isolated rolls · local candidates only. No probability
          inferred.
        </small>
      </details>
      {steps.reverse().map((e) => {
        const revisions = s.events.filter((row) => row.corrects === e.step);
        const paid = recorded.get(e.step);
        const replacement =
          paid === null && e.currency
            ? sessionTotal(
                [e.currency, ...(e.additional ?? [])],
                e.quantity ?? 1,
                rates,
                e.additionalQuantities,
              )
            : null;
        const changes = stepChanges(e);
        return (
          <div key={e.id} className="event">
            <div className="event-step">
              <strong>
                #{e.step} ·{" "}
                {e.outcome === "revealed"
                  ? e.reason + " · " + (e.currency ?? "Free")
                  : e.currency
                    ? [
                        e.quantity + " × " + e.currency,
                        ...(e.additional ?? []).map(
                          (n, i) =>
                            (e.additionalQuantities?.[i] ?? 1) + " × " + n,
                        ),
                      ].join(" + ")
                    : e.corrects
                      ? "Correction to #" + e.corrects
                      : e.kind}
              </strong>
              <small>
                {new Date(e.at).toLocaleTimeString()}{" "}
                {e.outcome !== "unknown" && e.outcome !== "revealed"
                  ? e.outcome
                  : ""}
              </small>
            </div>
            <div className="event-change">
              {e.kind === "correction"
                ? "Updated cost to " + display.format(e.cost)
                : changes.join(" · ") || e.reason || e.outcome}
            </div>
            <b className="event-cost">
              {paid === null
                ? replacement
                  ? "≈ " + display.format(replacement)
                  : "Unpriced"
                : paid !== undefined
                  ? (e.estimated ? "≈ " : "") + display.format(paid)
                  : ""}
            </b>
            {s.closed && e.after && (
              <button
                aria-label={"Edit step " + e.step}
                onClick={() => openEditor(e.step)}
              >
                Edit
              </button>
            )}
            {editing === e.step && e.after && (
              <Pending
                key={e.id}
                s={{ ...s, current: e.before, pending: e.after }}
                original={e}
                data={data}
                send={(action) => {
                  if (
                    action.op === "confirm" ||
                    action.op === "gap" ||
                    action.op === "reveal"
                  )
                    send({ op: "edit", step: e.step, action });
                  openEditor(0);
                }}
              />
            )}
            {!s.closed &&
              (e.kind === "attempt" || e.kind === "gap") &&
              (step === e.step ? (
                <div className="market-line">
                  <label>
                    Corrected total (
                    {s.initial.scope.accounting
                      ? (currentDisplay.rates.factors?.[
                          s.initial.scope.accounting
                        ]?.label ?? s.initial.scope.accounting)
                      : "Ex"}
                    )
                    <input
                      value={value}
                      onChange={(x) => edit(x.target.value)}
                    />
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
            <details className="event-evidence">
              <summary>Evidence{revisions.length ? " · edited" : ""}</summary>
              <pre>
                {JSON.stringify(
                  revisions.length
                    ? {
                        original: s.events.find((row) => row.step === e.step),
                        revisions,
                      }
                    : e,
                  null,
                  2,
                )}
              </pre>
            </details>
          </div>
        );
      })}
    </>
  );
}
function SessionPanel({ data, send }: { data: BenchState; send: Send }) {
  const s = data.session;
  const display = historical(s?.initial.scope.accounting, usePriceDisplay());
  const [reason, note] = useState("");
  const [reset, askReset] = useState(false);
  const totals = s && balance(s);
  const closed = s?.closed && s.closed !== resetReason;
  const missing = s
    ? [...recordedCosts(s).values()].filter((v) => v === null).length
    : 0;
  const market = data.rateScope ?? data.latest?.scope;
  const replacement =
    s && missing && market && sameScope(market, s.current.scope)
      ? estimatedSpend(s, { ...data.indicative, ...data.costs })
      : null;
  const summary = s && totals && (
    <>
      <div className="totals">
        <span>
          Budget<b>{display.format(s.initial.policy.investment)}</b>
        </span>
        <span>
          {replacement !== null
            ? "Estimated spend"
            : missing
              ? "Known spend"
              : "Spent"}
          <b>
            {replacement !== null
              ? "≈ " + display.format(replacement)
              : missing && !totals.spent
                ? "Incomplete"
                : (totals.estimated ? "≈ " : "") + display.format(totals.spent)}
          </b>
        </span>
        <span>
          Remaining
          <b>
            {totals.estimated && totals.remaining !== null ? "≈ " : ""}
            {display.format(totals.remaining)}
          </b>
        </span>
      </div>
      {missing > 0 && (
        <p>
          {missing} unpriced {missing === 1 ? "step" : "steps"} · ≈ shows cached
          replacement estimates only. Actual spend unknown.
        </p>
      )}
      <details>
        <summary>
          Starting item ·{" "}
          <span data-rarity={s.initial.item.rarity}>{s.initial.item.name}</span>{" "}
          ·{" "}
          {s.initial.value === null
            ? "No starting price"
            : display.format(s.initial.value)}
        </summary>
        <Item snap={s.initial} />
      </details>
    </>
  );
  const separate = s && data.latest && !compatible(s.current, data.latest);
  return (
    <div className="bench-card">
      <h2>Crafting session</h2>
      {(!s || s.closed) && (
        <div className="session-result">
          <div>
            {closed && s ? (
              <Item snap={s.current} />
            ) : data.latest ? (
              <Item snap={data.latest} />
            ) : (
              <p>Inspect an item in Overview to start a session.</p>
            )}
          </div>
          <div>
            {closed && s && (
              <>
                <h3>Closed · {s.closed}</h3>
                {summary}
              </>
            )}
            <button
              className="preview"
              disabled={!data.latest}
              onClick={() => send({ op: "start" })}
            >
              Start session
            </button>
            {closed && s && data.latest && !same(s.current, data.latest) && (
              <small>
                Previous craft saved. Next item · {data.latest.item.name} · iLvl{" "}
                {data.latest.item.level}
              </small>
            )}
          </div>
        </div>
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
          {!s.closed && summary}
          {!s.closed && !s.pending && s.target && (
            <p>
              Personal target · {s.target.label} {data.rollView?.goals?.reason}{" "}
              <button onClick={() => send({ op: "target", target: null })}>
                Release target
              </button>
            </p>
          )}
          {!s.closed && !s.pending && s.routePin && (
            <button onClick={() => send({ op: "route", pin: null })}>
              Unpin route
            </button>
          )}
          {!s.closed &&
            data.latest &&
            same(s.pending ?? s.current, data.latest) &&
            data.next &&
            data.rollView &&
            data.advice && (
              <NextCraft
                {...(!s.pending
                  ? { pin: (pin: string | null) => send({ op: "route", pin }) }
                  : {})}
                key={data.next.scanId}
                context={data.next}
                view={data.rollView}
                advice={data.advice}
              />
            )}
          {s.closed ? null : s.pending ? (
            <Pending
              key={data.contextKey + "-" + s.pending.at}
              s={s}
              data={data}
              send={send}
            />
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
          <History s={s} send={send} data={data} />
        </>
      )}
    </div>
  );
}
export const craftSections = [
  "Overview",
  "Simulation",
  "Returns",
  "Item prices",
  "Session",
] as const;
export type CraftSection = (typeof craftSections)[number];
export function Workbench({
  section,
  notify,
}: {
  section: CraftSection;
  notify: (pending: boolean) => void;
}) {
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
  const pending = !!data?.session?.pending;
  useEffect(() => notify(pending), [pending, notify]);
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
  const [draft, setDraft] = useState<Draft>({ key: "", rows: [], pin: "" });
  const [saved, remember] = useState<Target>();
  const snap = data?.latest;
  const [detail, setDetail] = useState(false);
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {section === "Returns" &&
        (data && snap ? (
          <ReturnPanel
            draft={draft}
            setDraft={setDraft}
            key={data.token + "-" + (data.session?.id ?? "standalone")}
            data={data}
            send={send}
          />
        ) : (
          <p>Scan equipment to compare returns.</p>
        ))}
      {section === "Simulation" &&
        (data?.rollView && snap ? (
          <Simulation
            key={JSON.stringify([
              data.contextKey,
              data.token,
              data.session?.revision,
            ])}
            data={data}
            saved={saved}
            remember={remember}
          />
        ) : (
          <p>Inspect equipment in Overview to simulate a craft.</p>
        ))}
      <fieldset
        className="bench-card inspection-card"
        hidden={section !== "Overview"}
        disabled={busy}
      >
        <div className="inspection-layout">
          <div>
            {snap ? (
              <>
                <Item snap={snap} compact={!detail} />
                {!!data?.rollView?.fit?.matches.length && (
                  <details>
                    <summary>
                      Build fit · {data.rollView.fit.matches.length} eligible
                    </summary>
                    <small>
                      Preference points only. Popularity and fit do not
                      establish a selling price.
                    </small>
                    {data.rollView.fit.matches.map((m) => (
                      <p key={m.id}>
                        <strong>{m.name}</strong> · {m.archetype} · {m.state} ·{" "}
                        {Number(m.score.toFixed(2))} points
                        {m.popularity !== undefined && (
                          <>
                            {" "}
                            · {Number((100 * m.popularity).toFixed(2))}%
                            popularity
                          </>
                        )}
                        <br />
                        <small>
                          {m.evidence.source} · reviewed {m.evidence.checked}
                        </small>
                      </p>
                    ))}
                    {!!data.rollView.fit.targets.length && (
                      <p>
                        Suggested modifier groups ·{" "}
                        {data.rollView.fit.targets
                          .map(
                            (t) =>
                              modifierLabel(t.group) +
                              " (" +
                              Number(t.weight.toFixed(2)) +
                              ")",
                          )
                          .join(", ")}
                      </p>
                    )}
                  </details>
                )}
                {data.rollView?.goals?.personal && (
                  <p>
                    Personal target · {data.rollView.goals.personal.label}{" "}
                    {data.rollView.goals.reason}
                  </p>
                )}
                {detail && snap.source === "paste" && (
                  <small>Pasted test item</small>
                )}
                <div className="verdict" data-verdict={snap.decision.verdict}>
                  <strong>{snap.decision.verdict}</strong>{" "}
                  {snap.decision.reason}
                </div>
              </>
            ) : (
              <>
                <h2>Inspect equipment</h2>
                <p>Hover an item in PoE2 and press Alt+2.</p>
              </>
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
            {snap && (
              <div hidden={!detail}>
                {snap.guide.reason !== snap.decision.reason && (
                  <p>{snap.guide.reason}</p>
                )}
                {data?.rollView && (
                  <>
                    <Outcome
                      key={"outcome:" + snap.item.itemText}
                      snap={snap}
                      view={data.rollView}
                    />
                    <PoolDetails
                      pool={data.rollView}
                      bench
                      key={snap.item.itemText}
                    />
                  </>
                )}
                <details>
                  <summary>Diagnostics</summary>
                  <small>
                    {snap.scope.league} {data?.gameVersion || snap.scope.patch}{" "}
                    {data?.stale ? "Stale prices" : ""}
                  </small>
                  <pre>{data?.report || "Waiting for a scan"}</pre>
                </details>
              </div>
            )}
          </div>
          {snap && (
            <div className="craft-options">
              <div className="market-line">
                <h2>Crafting options</h2>
                <nav className="segments" aria-label="Inspection depth">
                  {["Summary", "Details"].map((label) => (
                    <button
                      key={label}
                      aria-pressed={detail === (label === "Details")}
                      onClick={() => setDetail(label === "Details")}
                    >
                      {label}
                    </button>
                  ))}
                </nav>
              </div>
              {data?.advice ? (
                <Methods
                  key={snap.item.itemText}
                  advice={data.advice}
                  detailed={detail}
                />
              ) : (
                <p>{snap.guide.reason}</p>
              )}
            </div>
          )}
        </div>
      </fieldset>
      <fieldset
        className="craft-session"
        hidden={section !== "Session"}
        disabled={busy}
      >
        {data && (
          <SessionPanel key={data.session?.id} data={data} send={send} />
        )}
      </fieldset>
    </>
  );
}
