import type { ScreenProps } from "./main";
import { Panel } from "../../../packages/ui";
import type { Request } from "../../../packages/framework";

import { useEffect, useId, useMemo, useRef, useState } from "react";
function UsedCurrency({ units }: { units: ScreenProps["state"]["units"] }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [query, type] = useState("");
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
      {x.events.map((a) => (
        <article key={a.step}>
          <p>
            #{a.step} · {a.kind} {a.corrects && "for #" + a.corrects} ·{" "}
            {new Date(a.at).toLocaleString()}
          </p>
          {a.kind !== "stop" && (
            <>
              <strong>
                {a.quantity} {a.currency} · {a.cost ?? "Unknown"} {x.currency}{" "}
                {a.estimated && "estimated"}
              </strong>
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
                    step({
                      op: "confirm",
                      currency: f.get("currency") as string,
                      quantity: Number(f.get("qty")),
                      cost: f.get("cost") ? Number(f.get("cost")) : null,
                      explicit: true,
                    });
                  }}
                >
                  <div className="grid">
                    <UsedCurrency units={s.units} />
                    <label>
                      Quantity
                      <input
                        type="number"
                        name="qty"
                        min="1"
                        defaultValue="1"
                        required
                      />
                    </label>
                    <label>
                      Total cost in {x.currency} · blank if unknown
                      <input type="number" name="cost" min="0" step="any" />
                    </label>
                  </div>
                  <div className="row">
                    <button className="primary">Confirm payment</button>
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
