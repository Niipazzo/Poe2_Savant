import { useEffect, useState, useRef } from "react";
import {
  reviewState,
  units,
  type CaptureView,
  type CaptureCommand,
} from "./capture";
export function Captures() {
  const [view, set] = useState<CaptureView>(),
    [error, fail] = useState(""),
    [filter, search] = useState("");
  const [queue, setQueue] = useState(false);
  const [help, showHelp] = useState(false);
  const expanded = help || view?.enabled === false;
  const seq = useRef(0);
  function load(command?: CaptureCommand) {
    const id = ++seq.current;
    void window.savant.captures(command).then(
      (v) => {
        if (id === seq.current) {
          set(v);
          fail("");
        }
      },
      () => {
        if (id === seq.current)
          fail(
            command && "edit" in command
              ? "Couldn’t save this review. Check the edited fields."
              : command
                ? "Couldn’t update Market Capture. Retry the action."
                : "Couldn’t refresh saved asks. Try again.",
          );
      },
    );
  }
  useEffect(() => {
    const off = window.savant.onCapture(() => load());
    load();
    return off;
  }, []);
  const all = (view?.rows ?? []).map((r) => ({
    ...r,
    assessment: reviewState(r),
  }));
  const pending = all.filter((r) => r.assessment.pending);
  const rows = (queue ? pending : all).filter((r) =>
    (r.name + " " + r.base + " " + r.mods.join(" "))
      .toLowerCase()
      .includes(filter.toLowerCase()),
  );
  return (
    <div className="captures">
      <div className="capture-title">
        <h1>Market Capture</h1>
        {view?.enabled && (
          <button
            className="capture-help"
            aria-label="Market Capture help"
            aria-expanded={expanded}
            aria-controls="capture-guide"
            onClick={() => showHelp(!help)}
          >
            ?
          </button>
        )}
        {view && (
          <button
            className="capture-toggle"
            onClick={() => {
              showHelp(false);
              load({ enable: !view.enabled });
            }}
          >
            {view.enabled ? "Disable Alt+5" : "Enable Alt+5 for this session"}
          </button>
        )}
      </div>
      <p id="capture-guide" hidden={!expanded}>
        Alt+5 reads the visible English market once per press while PoE2 is
        focused. Use it with Search Results open. Savant saves asking prices,
        item details and visible filters locally. Hidden filters stay unknown.
        Screenshots are discarded. Nothing is uploaded or used for automatic
        valuation.
      </p>
      {error ? (
        <div role="alert">
          {error} <button onClick={() => load()}>Refresh</button>
        </div>
      ) : (
        view?.status &&
        !["Ready · Alt+5", "Disabled"].includes(view.status) && (
          <p
            role={view.status.startsWith("Capture failed") ? "alert" : "status"}
          >
            {view.status}
          </p>
        )
      )}
      {view && (
        <>
          <div className="capture-tools">
            <input
              aria-label="Filter asks"
              placeholder="Find item or modifier"
              value={filter}
              onChange={(e) => search(e.target.value)}
            />
            <div className="segments">
              <button aria-pressed={!queue} onClick={() => setQueue(false)}>
                All asks · {all.length}
              </button>
              <button aria-pressed={queue} onClick={() => setQueue(true)}>
                Review · {pending.length}
              </button>
            </div>
          </div>
          {!rows.length && (
            <p>
              {filter
                ? "No matching asks"
                : queue
                  ? "Review queue empty"
                  : view.enabled
                    ? "Press Alt+5 on market search results to capture your first listings."
                    : "No saved asks yet."}
            </p>
          )}
          {rows.map((r) => (
            <details key={r.id}>
              <summary>
                <strong>
                  {r.name} · {r.base}
                </strong>{" "}
                — {r.amount} {r.unit} ·{" "}
                {r.reviewed
                  ? "Reviewed"
                  : r.assessment.grade + " OCR confidence"}
                {r.ambiguous ? " · Possible repeat" : ""}
                {r.assessment.pending ? " · Review" : ""}
              </summary>
              {r.assessment.pending && (
                <p>{r.assessment.reasons.join(" · ")}</p>
              )}
              <p>
                {new Date(r.context.at).toLocaleString()} ·{" "}
                {r.context.league || "Unknown league"} ·{" "}
                {r.context.patch || "Unknown patch"} (settings) ·{" "}
                {r.age ?? "Unknown listing age"} · Seen {r.seen}×
              </p>
              <p>
                {r.search.category ?? "Unknown category"} ·{" "}
                {r.search.shown ?? "?"} shown of {r.search.matched ?? "?"}{" "}
                matched · {r.search.filters.join(" · ") || "Filters unknown"}
              </p>
              <p>
                {r.quality} {r.corrupted ? "Corrupted" : ""}
              </p>
              <p>
                {r.tiers.map((t, i) => (
                  <span key={i}>
                    {i + 1}. {t ?? "?"} {r.mods[i]}
                    <br />
                  </span>
                ))}
              </p>
              <form
                key={JSON.stringify([r.name, r.base, r.amount, r.unit, r.mods])}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  const get = (k: string) => (f.get(k) as string).trim();
                  load({
                    edit: r.id,
                    name: get("name"),
                    base: get("base"),
                    level: Number(get("level")),
                    unit: get("unit"),
                    amount: Number(get("amount")),
                    mods: get("mods").split("\n"),
                  });
                }}
              >
                <input aria-label="Name" name="name" defaultValue={r.name} />
                <input aria-label="Base" name="base" defaultValue={r.base} />
                <input
                  aria-label="Item level"
                  type="number"
                  min="1"
                  max="100"
                  name="level"
                  defaultValue={r.level}
                />
                <input
                  aria-label="Ask amount"
                  type="number"
                  step="any"
                  name="amount"
                  defaultValue={r.amount}
                />
                <select aria-label="Currency" name="unit" defaultValue={r.unit}>
                  {units.map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </select>
                <textarea
                  aria-label="Modifier lines"
                  rows={r.mods.length}
                  name="mods"
                  defaultValue={r.mods.join("\n")}
                />
                <button>Save review</button>
                <button type="button" onClick={() => load({ remove: r.id })}>
                  Remove
                </button>
              </form>
            </details>
          ))}
        </>
      )}
    </div>
  );
}
