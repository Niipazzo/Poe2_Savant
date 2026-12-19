import type { ScreenProps } from "./main";
import { Panel } from "../../../packages/ui";
import type { Request } from "../../../packages/framework";

import { Units } from "./Market";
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
                    <label>
                      Used currency
                      <select name="currency" defaultValue="" required>
                        <option disabled value="">
                          Choose currency
                        </option>
                        <Units state={s} />
                      </select>
                    </label>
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
                      Total cost in {x.currency} · blank to estimate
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
                      {r?.goals.map((g) => (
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
