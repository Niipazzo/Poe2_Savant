import { useState } from "react";
import type { ScreenProps } from "./main";
import { EquipmentInput, Panel, Verdict } from "../../../packages/ui";
export function Inspect({ state: s, send }: ScreenProps) {
  const [text, edit] = useState("");
  const r = s.result,
    session = s.session;

  const plan = (p: NonNullable<typeof r>["plans"][number]) => (
    <article className="stack" key={p.id}>
      <strong>{p.name}</strong>
      {p.inputs.length > 0 && <p>Requires {p.inputs.join(" + ")}</p>}
      <div className="grid stats">
        <span>
          <small>Upfront cost</small>
          {p.formatted.cost}
        </span>
        <span>
          <small>Expected profit</small>
          {p.formatted.profit}
        </span>
        <span>
          <small>Loss risk</small>
          {p.loss === null ? "Unknown" : p.loss + "%"}
        </span>
      </div>
      {p.expected !== null && (
        <small>
          Expected spend {p.formatted.expected} · Maximum spend{" "}
          {p.formatted.maximum}
        </small>
      )}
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
              <strong className="amount">{r.price}</strong>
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
            <p>
              {r.catalogue.defence ?? "Unknown base"} ·{" "}
              {r.catalogue.open
                ? `Open prefixes ${r.catalogue.open.Prefix} · Open suffixes ${r.catalogue.open.Suffix}`
                : "Unknown capacity"}
            </p>
            {r.modifiers.map((v, i) => {
              const line = r.catalogue.lines[i];
              return (
                <p key={i}>
                  {line?.header && (
                    <small>
                      {line.header}
                      <br />
                    </small>
                  )}
                  {v}
                  {line && (
                    <>
                      <br />
                      {line.side ?? "Unknown side"} ·{" "}
                      {line.group ?? "Unknown group"} ·{" "}
                      {line.tags?.join(", ") || "Unknown tags"}
                      <br />
                      {line.tier ? `Copied T${line.tier}` : "Unknown tier"} ·
                      Catalogue {line.ranges?.join(", ") ?? "unknown"} ·{" "}
                      {line.state} · {line.reason}
                    </>
                  )}
                </p>
              );
            })}
            <p>
              Eligible catalogue affixes ·{" "}
              {r.catalogue.eligible?.join(", ") ?? "Unknown"}
              {r.catalogue.eligible?.length === 0 && "None"}
            </p>
            {r.ranges.map((b, i) => (
              <p key={i}>
                {b.source} · {b.label}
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
      {s.capabilities.includes("crafting") && (r || session) && (
        <div className="row">
          <button
            onClick={() =>
              void send({
                version: 1,
                op: "session",
                id: session?.id ?? null,
                revision: session?.revision ?? 0,
                token: s.token,
                action: session?.pending
                  ? "ignore"
                  : session
                    ? "stop"
                    : "start",
              })
            }
          >
            {session?.pending
              ? "Ignore pending scan"
              : session
                ? "Stop session"
                : "Start session"}
          </button>
          {session && (
            <small>
              {session.steps} recorded steps{" "}
              {session.pending
                ? "· Pending scan remains saved until dismissed"
                : ""}
            </small>
          )}
        </div>
      )}
      <Panel title={r ? "Rescan equipment" : "Inspect an item"}>
        <div className="stack">
          {!r && (
            <p>
              Hover over equipment in Path of Exile 2 and press <kbd>Ctrl</kbd>{" "}
              + <kbd>C</kbd>. Paste the copied text below.
            </p>
          )}
          <EquipmentInput
            text={text}
            edit={edit}
            rows={r ? 3 : 8}
            inspect={() => {
              void send({ version: 1, op: "inspect", text }).then((ok) => {
                if (ok) edit((old) => (old === text ? "" : old));
              });
            }}
          >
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
              <small>Paste a copied item to inspect it</small>
            )}
          </EquipmentInput>
        </div>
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
