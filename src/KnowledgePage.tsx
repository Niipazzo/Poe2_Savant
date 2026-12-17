import type { Evidence } from "./evidence";
import { useEffect, useState } from "react";
import type { BuilderView } from "./builderView";
export function KnowledgePage() {
  const [view, set] = useState<BuilderView>();
  const [confirm, ask] = useState(false);
  const [error, fail] = useState(false);
  const read = window.savant.knowledge!;
  function refresh(cmd?: "check" | "undo") {
    void read(cmd).then(
      (v) => {
        if (v.busy || !v.canUndo) ask(false);
        set(v);
        fail(false);
      },
      () => fail(true),
    );
  }
  useEffect(() => {
    refresh();
    const id = setInterval(() => refresh(), 1500);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="knowledge">
      <h1>Knowledge</h1>
      <div className="bench-card">
        <div className="market-line">
          <h2>Modifier references · Development</h2>
          <button
            className="preview"
            disabled={!view || view.busy || view.unavailable}
            onClick={() => refresh("check")}
          >
            Check for updates
          </button>
        </div>
        <p role="status">{error ? "Builder unavailable" : view?.status}</p>
        <small>
          Path of Building · Daily while Savant runs ·{" "}
          {view?.checked
            ? "Last checked " + new Date(view.checked).toLocaleString()
            : "No completed check yet"}
        </small>
        <p>
          Local references only. No uploads. Trade prices refresh separately.
        </p>
        {view?.versions.map((v) => (
          <div key={v.patch} className="version">
            <b>Patch {v.patch}</b>
            <span>{v.bases.toLocaleString()} bases</span>
            <span>{v.mods.toLocaleString()} tiers</span>
            <code>{v.revision.slice(0, 10)}</code>
          </div>
        ))}
      </div>
      <div className="bench-card">
        <div className="market-line">
          <h2>Update history</h2>
          {view?.canUndo && (
            <button disabled={view.busy} onClick={() => ask(true)}>
              Roll back latest
            </button>
          )}
        </div>
        {confirm && (
          <>
            <p>
              Restore the previous reference? Your observations, prices and
              craft history stay intact.
            </p>
            <button
              disabled={view?.busy}
              onClick={() => {
                ask(false);
                refresh("undo");
              }}
            >
              Confirm rollback
            </button>{" "}
            <button onClick={() => ask(false)}>Cancel</button>
          </>
        )}
        {view?.history.length ? (
          view.history.map((h, i) => (
            <div className="event" key={i}>
              <time>{new Date(h.at).toLocaleString()}</time>
              {h.message}
            </div>
          ))
        ) : (
          <p>No changes recorded yet.</p>
        )}
        <small>
          Incomplete or conflicting data stays inactive. Rescan equipment after
          an update to see the new reference.
        </small>
      </div>
      <ReviewQueue />
    </div>
  );
}
function ReviewQueue() {
  const [rows, set] = useState<Evidence[]>([]);
  const [mode, filter] = useState("Open");
  const [status, message] = useState("");
  const [busy, working] = useState(false);
  const [limit, more] = useState(12);
  const read = window.savant.evidence!;
  function refresh(id?: string, note?: string) {
    working(true);
    message("");
    void read(id, note)
      .then(
        (next) => {
          set(next);
          if (id) {
            const selected = next.find((row) => row.id === id);
            message(
              selected?.checks.every((c) => c.state === "Verified")
                ? "Verified against the active reference."
                : "Review saved. Unsupported definitions remain unverified.",
            );
          }
        },
        () => message("Could not read or save evidence. Refresh and retry."),
      )
      .finally(() => working(false));
  }
  useEffect(() => {
    refresh();
  }, []);
  const visible = rows.filter((row) => {
    const verified = row.checks.every((c) => c.state === "Verified");
    return (
      mode === "All" ||
      (mode === "Verified"
        ? verified
        : mode === "Reviewed"
          ? !!row.notes.length
          : !verified && !row.notes.length)
    );
  });
  return (
    <div className="bench-card modifier-review">
      <div className="market-line">
        <h2>Modifier evidence · {visible.length}</h2>
        <select
          aria-label="Evidence filter"
          value={mode}
          onChange={(event) => {
            filter(event.target.value);
            more(12);
          }}
        >
          {["Open", "Reviewed", "Verified", "All"].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <button disabled={busy} onClick={() => refresh()}>
          Refresh evidence
        </button>
      </div>
      <p>
        Review notes stay local. Only a trusted match can verify a definition.
        Weights remain separate.
      </p>
      {status && <p aria-live="polite">{status}</p>}
      {!visible.length && !busy && (
        <small>
          No items in this view. Scan equipment with your game hotkey, then
          refresh.
        </small>
      )}
      {visible.slice(0, limit).map((row) => (
        <details key={row.id}>
          <summary>
            {row.name} ·{" "}
            {row.checks.some((c) => c.state === "Conflict")
              ? "Conflict"
              : row.checks.some((c) => c.state === "Pending")
                ? "Pending"
                : "Verified"}{" "}
            · {new Date(row.at).toLocaleString()}
          </summary>
          <small>
            {row.scope.league || "League unset"} ·{" "}
            {row.scope.patch || "Patch unset"} · Reference {row.revision}
          </small>
          {row.checks.map((c, i) => (
            <p key={i}>
              <b>
                {c.name} · {c.state}
              </b>{" "}
              · {c.reason} {c.definition && <code>{c.definition}</code>}
            </p>
          ))}
          <small>{row.checks[0]?.source}</small>
          <pre>{row.text}</pre>
          {row.previous?.map((v, i) => (
            <p key={i}>
              Previous reference · {v.revision} ·{" "}
              {v.checks
                .map((c) => c.name + " " + c.state + " (" + c.reason + ")")
                .join(" / ")}
            </p>
          ))}
          {row.notes.map((note, i) => (
            <p key={i}>{note}</p>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const note = new FormData(e.currentTarget).get("note");
              if (typeof note === "string") refresh(row.id, note);
            }}
          >
            <textarea
              name="note"
              aria-label="Supporting evidence"
              maxLength={1000}
              placeholder="Optional source link, reference revision or review notes"
            />
            <button disabled={busy}>Recheck and save review</button>
          </form>
        </details>
      ))}
      {visible.length > limit && (
        <button onClick={() => more(limit + 12)}>Show more</button>
      )}
    </div>
  );
}
