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
    </div>
  );
}
