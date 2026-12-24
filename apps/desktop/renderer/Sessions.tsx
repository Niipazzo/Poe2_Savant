import type { ScreenProps } from "./main";
import { Panel } from "../../../packages/ui";
import { combinedTotal, type Request } from "../../../packages/framework";

import { useEffect, useId, useMemo, useRef, useState } from "react";
function UsedCurrency({
  units,
  query,
  type,
}: {
  units: ScreenProps["state"]["units"];
  query: string;
  type: (q: string) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);

  const [open, expand] = useState(false);
  const [index, highlight] = useState(0);
  const ordered = useMemo(
    () =>
      [...units].sort((a, b) =>
        a.label.localeCompare(b.label, "en", { sensitivity: "base" }),
      ),
    [units],
  );
  const words = query.trim().toLowerCase().split(/\s+/);
  const matches = ordered.filter((u) =>
    words.every((word) => u.label.toLowerCase().includes(word)),
  );
  const choice = matches.find(
    (u) => u.label.toLowerCase() === query.trim().toLowerCase(),
  );
  const current = matches[index];
  useEffect(() => {
    input.current?.setCustomValidity(
      choice ? "" : "Choose a currency from the list.",
    );
  }, [choice, query]);
  useEffect(() => {
    if (open)
      document
        .getElementById(id + "-" + index)
        ?.scrollIntoView({ block: "nearest" });
  }, [open, index, id]);
  const choose = (unit: typeof current) => {
    if (!unit) return;
    type(unit.label);
    highlight(0);
    expand(false);
  };
  return (
    <div className="currency-combo">
      <label htmlFor={id}>Used currency</label>
      <input type="hidden" name="currency" value={choice?.id ?? ""} />
      <input
        ref={input}
        id={id}
        role="combobox"
        required
        autoComplete="off"
        placeholder="Search currencies"
        aria-expanded={open}
        aria-controls={id + "-list"}
        aria-autocomplete="list"
        aria-activedescendant={open && current ? id + "-" + index : undefined}
        value={query}
        onChange={(e) => {
          type(e.target.value);
          highlight(0);
          expand(true);
        }}
        onFocus={(e) => {
          e.target.select();
          expand(true);
        }}
        onClick={() => expand(true)}
        onBlur={() => expand(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            e.stopPropagation();
            expand(false);
          }
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            expand(true);
            highlight(
              Math.max(
                0,
                Math.min(
                  matches.length - 1,
                  index + (open ? (e.key === "ArrowDown" ? 1 : -1) : 0),
                ),
              ),
            );
          }
          if (e.key === "Enter" && open) {
            e.preventDefault();
            choose(current);
          }
        }}
      />
      {open && (
        <div
          id={id + "-list"}
          role="listbox"
          aria-label="Currencies"
          onMouseDown={(e) => e.preventDefault()}
        >
          {matches.map((unit, i) => (
            <div
              key={unit.id}
              id={id + "-" + i}
              role="option"
              aria-selected={i === index}
              onClick={() => choose(unit)}
            >
              {unit.label}
            </div>
          ))}
          {!matches.length && <small>No matching currency</small>}
        </div>
      )}
    </div>
  );
}

function PaymentFields({ state: s }: Pick<ScreenProps, "state">) {
  const x = s.session!;
  const [rows, setRows] = useState([{ query: "", qty: "1" }]);
  const [echo, setEcho] = useState(false);
  const [override, edit] = useState<string | null>(null);
  function update(next: typeof rows) {
    setRows(next);
    edit(null);
  }
  const lines = x.reveal
    ? echo
      ? [{ rate: x.rates[x.echoId ?? ""], quantity: 1 }]
      : []
    : rows.map(({ query, qty }) => {
        const unit = s.units.find(
          (u) => u.label.toLowerCase() === query.trim().toLowerCase(),
        );
        return { rate: unit && x.rates[unit.id], quantity: Number(qty) };
      });
  const total = combinedTotal(lines, Date.now());
  const rate = lines[0]?.rate;
  const currency =
    s.units.find((u) => u.id === x.currency)?.label ?? x.currency;
  const automatic = override === null && total !== null;
  return (
    <>
      {x.reveal ? (
        <>
          <strong>Reveal desecrated {x.reveal.toLowerCase()}</strong>
          <label>
            <input
              type="checkbox"
              name="echo"
              disabled={!x.echoId}
              checked={echo}
              onChange={(e) => {
                setEcho(e.target.checked);
                edit(null);
              }}
            />{" "}
            Used Omen of Abyssal Echoes
          </label>
          {!echo && (
            <>
              <input type="hidden" name="cost" value="0" />
              <small>Free reveal · 0 {currency}</small>
            </>
          )}
        </>
      ) : (
        <>
          {rows.map(({ query, qty }, i) => (
            <div className="grid" key={i}>
              <UsedCurrency
                units={s.units}
                query={query}
                type={(value) =>
                  update(
                    rows.map((row, j) =>
                      i === j ? { ...row, query: value } : row,
                    ),
                  )
                }
              />
              <label>
                Quantity
                <input
                  type="number"
                  name="qty"
                  value={qty}
                  min="1"
                  max="100000"
                  required
                  onChange={(e) =>
                    update(
                      rows.map((row, j) =>
                        i === j ? { ...row, qty: e.target.value } : row,
                      ),
                    )
                  }
                />
              </label>
              {i > 0 && (
                <button
                  type="button"
                  onClick={() => update(rows.filter((_, j) => j !== i))}
                >
                  Remove
                </button>
              )}
            </div>
          ))}
          {rows.length < 9 && (
            <button
              type="button"
              onClick={() => update([...rows, { query: "", qty: "1" }])}
            >
              Add currency
            </button>
          )}
        </>
      )}
      {lines.length > 0 && (
        <>
          <div className="grid">
            <label>
              Total cost in {currency}
              <input
                name="cost"
                type="number"
                min="0"
                max="1000000000000"
                step="any"
                value={override ?? total ?? ""}
                onChange={(e) => edit(e.target.value)}
                placeholder="Unknown"
              />
            </label>
          </div>
          <input
            type="hidden"
            name="estimated"
            value={automatic ? "yes" : "no"}
          />
          {(x.reveal || rows[0]?.query) && (
            <div className="row">
              {lines.length > 1 && total !== null ? (
                <small>
                  {automatic ? "Estimated" : "Manual override"} · All currencies
                  combined
                </small>
              ) : rate && total !== null ? (
                <small>
                  {automatic ? "Estimated" : "Manual override"} · {rate.source}{" "}
                  · {Number(rate.price.toPrecision(6))} {currency} each{" "}
                  {rate.at > 0 ? "· " + new Date(rate.at).toLocaleString() : ""}
                </small>
              ) : (
                <small>
                  No usable exchange rate. Enter a total or leave it unknown.
                </small>
              )}
              {override !== null && total !== null && (
                <button type="button" onClick={() => edit(null)}>
                  Use estimate
                </button>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}

type Step = Extract<Request, { op: "step" }>["command"];
type Receipt = ScreenProps["state"]["history"][number];
function Timeline({
  row: x,
  step,
}: {
  row: Receipt;
  step?: (command: Step) => void;
}) {
  return (
    <div className="stack">
      <small>
        {x.league} · {x.patch} · {new Date(x.started).toLocaleString()}
      </small>
      <p>
        Recorded {x.spent} {x.currency}{" "}
        {x.includesEstimate && "(includes estimates)"} · Estimated total{" "}
        {x.estimated ?? "Unknown"} · Remaining {x.remaining ?? "Unknown"}{" "}
        {x.currency}
      </p>
      <p>
        Target {x.target || "Open"} · Route {x.pin || "Automatic"}
      </p>
      {x.sales.map((v, i) => (
        <p key={i}>
          Sale for matching item · {v.amount} {v.currency} ·{" "}
          {new Date(v.at).toLocaleString()}
        </p>
      ))}
      <section className="session-result">
        <h3>
          {x.closed ? "Final item" : "Current item"} · {x.rarity} {x.base}
        </h3>
        {x.modifiers.map((m, i) => {
          const event = x.events.find((e) => e.step === m.step);
          return (
            <div key={i}>
              <span>{m.text}</span>
              <small>
                {m.step === 0
                  ? "Original"
                  : "#" + m.step + " · " + (event?.action || "Observed change")}
              </small>
            </div>
          );
        })}
      </section>
      {x.events.map((a) => (
        <article key={a.step}>
          <p>
            #{a.step} · {a.kind} {a.corrects && "for #" + a.corrects} ·{" "}
            {new Date(a.at).toLocaleString()}
          </p>
          {a.kind !== "stop" && (
            <>
              <strong>
                {a.action} · {a.cost ?? "Unknown"} {x.currency}{" "}
                {a.estimated && "estimated"}
              </strong>
              {a.changes.map((change, i) => (
                <div
                  key={i}
                  className={
                    change.startsWith("Lost ") ? "step-loss" : "step-gain"
                  }
                >
                  {change.startsWith("Lost ") ? change : "Added " + change}
                </div>
              ))}
              {step && a.kind !== "correction" && (
                <details>
                  <summary>Correct cost</summary>
                  <form
                    className="row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      step({
                        op: "correct",
                        step: a.step,
                        cost: Number(new FormData(e.currentTarget).get("cost")),
                      });
                    }}
                  >
                    <label>
                      Actual cost in {x.currency}
                      <input
                        name="cost"
                        required
                        type="number"
                        step="any"
                        min="0"
                      />
                    </label>
                    <button>Save correction</button>
                  </form>
                </details>
              )}
            </>
          )}
        </article>
      ))}
    </div>
  );
}
export function Sessions({ state: s, send }: ScreenProps) {
  const x = s.session,
    r = s.result,
    base = { version: 1, token: s.token } as const;
  const step = (command: Step) => {
    if (x)
      void send({
        ...base,
        op: "step",
        command,
        id: x.id,
        revision: x.revision,
      });
  };
  const action = (action: "start" | "stop" | "ignore") =>
    void send({
      ...base,
      op: "session",
      action,
      id: x?.id ?? null,
      revision: x?.revision ?? 0,
    });
  const page = (offset: number) =>
    void send({ ...base, op: "history", offset });
  return (
    <>
      <Panel title={x?.name || "Crafting session"}>
        {x ? (
          <div className="stack" key={x.revision}>
            <Timeline row={x} step={step} />
            {x.pending ? (
              <>
                <h3>Pending change · verify item and payment</h3>
                <p>
                  Confirm only a step you performed. If uncertain, ignore and
                  rescan.
                </p>
                <form
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    if (x.reveal) {
                      step({
                        op: "reveal",
                        echo: f.has("echo"),
                        cost: f.get("cost") ? Number(f.get("cost")) : null,
                        estimated: f.get("estimated") === "yes",
                      });
                      return;
                    }
                    step({
                      op: "confirm",
                      additional: f.getAll("currency").slice(1).map(String),
                      additionalQuantities: f
                        .getAll("qty")
                        .slice(1)
                        .map(Number),
                      currency: f.get("currency") as string,
                      quantity: Number(f.get("qty")),
                      cost: f.get("cost") ? Number(f.get("cost")) : null,
                      explicit: true,
                      estimated: f.get("estimated") === "yes",
                    });
                  }}
                >
                  <PaymentFields state={s} />
                  <div className="row">
                    <button className="primary">
                      {x.reveal ? "Confirm reveal" : "Confirm payment"}
                    </button>
                    <button type="button" onClick={() => action("ignore")}>
                      Ignore scan
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <>
                <p>
                  Rescan through Inspect after each manual change. {r?.reason}
                </p>
                <div className="grid">
                  <label>
                    Target
                    <select
                      value={x.target || ""}
                      onChange={(e) => {
                        const group = e.target.value;
                        step({
                          op: "target",
                          target: group ? { group, label: group } : null,
                        });
                      }}
                    >
                      <option value="">Open</option>
                      {r?.goals
                        .slice()
                        .sort((a, b) => a.localeCompare(b))
                        .map((g) => (
                          <option key={g}>{g}</option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Route
                    <select
                      value={x.pin || ""}
                      onChange={(e) =>
                        step({ op: "route", pin: e.target.value || null })
                      }
                    >
                      <option value="">Automatic</option>
                      {r?.routes.map((o, i) => (
                        <option key={o.key} value={o.key}>
                          {i + 1} · {o.reason || o.key} {o.warning}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="row">
                  <button disabled={!r} onClick={() => step({ op: "review" })}>
                    Review latest scan
                  </button>
                  <button onClick={() => action("stop")}>Stop session</button>
                </div>
              </>
            )}
          </div>
        ) : r && s.capabilities.includes("crafting") ? (
          <button onClick={() => action("start")}>Start session</button>
        ) : (
          <p>Inspect equipment to begin.</p>
        )}
      </Panel>
      <Panel title="Completed sessions">
        <div className="stack">
          {s.history.map((h) => (
            <details key={h.id}>
              <summary>
                {h.name} · {h.closed} · {h.spent} {h.currency}
              </summary>
              <Timeline row={h} />
            </details>
          ))}
          <div className="row">
            <button
              disabled={!s.historyOffset}
              onClick={() => page(s.historyOffset - 25)}
            >
              Newer
            </button>
            <button
              disabled={s.history.length < 25}
              onClick={() => page(s.historyOffset + 25)}
            >
              Older
            </button>
          </div>
        </div>
      </Panel>
    </>
  );
}
