import { useState } from "react";
import type { ScreenProps } from "./main";
import { Panel, Icon, Verdict } from "../../../packages/ui";
export function Inspect({ state: s, send }: ScreenProps) {
  const [text, edit] = useState("");
  const r = s.result,
    session = s.session;
  const label = (id: string) => s.units.find((u) => u.id === id)?.label ?? id;
  const money = (n: number | null, id: string) =>
    n === null
      ? "Unknown"
      : n.toLocaleString(undefined, { maximumSignificantDigits: 6 }) +
        " " +
        label(id);
  const plan = (p: NonNullable<typeof r>["plans"][number]) => (
    <article className="stack" key={p.id}>
      <strong>{p.name}</strong>
      {p.inputs.length > 0 && <p>Requires {p.inputs.join(" + ")}</p>}
      <div className="grid stats">
        <span>
          <small>Cost</small>
          {money(p.cost, s.account)}
        </span>
        <span>
          <small>Expected profit</small>
          {money(p.profit, s.account)}
        </span>
        <span>
          <small>Loss risk</small>
          {p.loss === null ? "Unknown" : p.loss + "%"}
        </span>
      </div>
      {p.reason && <p>{p.reason}</p>}
      {p.recovery && (
        <p>
          Recovery after {p.recovery.tier} · {p.recovery.name} ·{" "}
          {p.recovery.inputs.join(" + ")}
        </p>
      )}
    </article>
  );
  return (
    <>
      {s.error && <p role="alert">{s.error}</p>}
      {s.unresolved && (
        <p role="alert">
          Check unavailable currency references in Limits before spending.
        </p>
      )}
      {s.pending && (
        <div role="status">Evaluating {s.pending}… Wait before acting.</div>
      )}
      {r && (
        <section className="panel stack">
          <div className="row between">
            <div>
              <h2>{r.name || r.base}</h2>
              <p>
                {r.rarity} · {r.base} · Level {r.level}
              </p>
            </div>
            <div>
              <h3>Estimated value</h3>
              <strong className="amount">{money(r.amount, r.unit)}</strong>
            </div>
          </div>
          <Verdict value={r.verdict} reason={r.reason} />
          <p>
            {r.confidence} confidence · {r.source || "No verified price"}{" "}
            {r.at ? " · " + new Date(r.at).toLocaleString() : ""}
          </p>
          {r.stale && (
            <p role="alert">Stale evidence · Check prices before acting.</p>
          )}
          {r.plans.filter((p) => p.id === r.action).map(plan)}
          {r.action && (
            <strong>
              Apply one step manually, then rescan before continuing.
            </strong>
          )}
          {r.stop && <p>{r.stop}</p>}
          <details>
            <summary>Modifiers and evidence</summary>
            {r.modifiers.map((v, i) => (
              <p key={i}>{v}</p>
            ))}
            {r.ranges.map((b, i) => (
              <p key={i}>
                {b.source} · {money(b.low, r.unit)} to {money(b.high, r.unit)}
              </p>
            ))}
            {[...new Set(r.restrictions)].map((v) => (
              <p key={v}>{v}</p>
            ))}
          </details>
          {r.plans.some((p) => p.id !== r.action) && (
            <details>
              <summary>Other options</summary>
              {r.plans.filter((p) => p.id !== r.action).map(plan)}
            </details>
          )}
        </section>
      )}
      {(r || session) && (
        <div className="row">
          <button
            onClick={() =>
              void send({ version: 1, op: "open", page: "workbench" })
            }
          >
            Open workbench
            <Icon name="Arrow" />
          </button>
          <button
            disabled={!!session?.pending}
            onClick={() =>
              void send({
                version: 1,
                op: "session",
                id: session?.id ?? null,
                revision: session?.revision ?? 0,
                token: s.token,
                action: session ? "stop" : "start",
              })
            }
          >
            {session ? "Stop session" : "Start session"}
          </button>
          {session && (
            <small>
              {session.steps} recorded steps{" "}
              {session.pending ? "· Review pending step in workbench" : ""}
            </small>
          )}
        </div>
      )}
      <Panel title={r ? "Rescan equipment" : "Inspect an item"}>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void send({ version: 1, op: "inspect", text }).then((ok) => {
              if (ok) edit((old) => (old === text ? "" : old));
            });
          }}
        >
          {!r && (
            <p>
              Hover over equipment in Path of Exile 2 and press <kbd>Ctrl</kbd>{" "}
              + <kbd>C</kbd>. Paste the copied text below.
            </p>
          )}
          <label>
            Item text
            <textarea
              rows={r ? 3 : 8}
              maxLength={64000}
              value={text}
              onChange={(e) => edit(e.target.value)}
              placeholder="Paste English item text here…"
            />
          </label>
          <div className="row between">
            <button className="primary" disabled={!text.trim()}>
              <Icon name="Inspect" />
              Inspect item
            </button>
            {r || s.pending ? (
              <button
                type="button"
                onClick={() =>
                  void send({ version: 1, op: "cancel", token: s.token })
                }
              >
                Clear inspection
              </button>
            ) : (
              <small>Configure a game shortcut in Settings</small>
            )}
          </div>
        </form>
      </Panel>
      {!r && !s.pending && (
        <div className="row between">
          <small>
            {s.knowledge.blocked
              ? "Manual Review · Check game knowledge"
              : s.knowledge.status}
          </small>
          <small>Local inspection · Manual actions only</small>
        </div>
      )}
    </>
  );
}
