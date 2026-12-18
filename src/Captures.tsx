import { type Cue, tones, playCue } from "./captureSound";
import { useEffect, useState, useRef } from "react";
import {
  description,
  parseDescription,
  reviewState,
  units,
  type CaptureView,
  type CaptureCommand,
} from "./capture";
function SoundControl() {
  const [cue, set] = useState<Cue>(),
    [open, toggle] = useState(false),
    [error, fail] = useState(false);
  useEffect(() => {
    void window.savant.captureSound().then(set, () => fail(true));
  }, []);
  function change(next: Cue) {
    set(next);
    fail(false);
    void window.savant.captureSound(next).catch(() => fail(true));
  }
  if (!cue) return error ? <span>Sound unavailable</span> : null;
  const off = cue.tone === "Off";
  return (
    <div
      className="cue-control"
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle(false);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
      }}
    >
      <button aria-expanded={open} onClick={() => toggle(!open)}>
        Sound · {off || !cue.volume ? "Off" : cue.tone}
      </button>
      {open && (
        <div className="cue-options">
          <label>
            Capture sound
            <select
              value={cue.tone}
              onChange={(e) =>
                change({ ...cue, tone: tones[e.target.selectedIndex]! })
              }
            >
              {tones.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Volume · {cue.volume}%
            <input
              aria-label="Volume"
              type="range"
              min="0"
              max="100"
              disabled={off}
              value={cue.volume}
              onChange={(e) =>
                change({ ...cue, volume: e.target.valueAsNumber })
              }
            />
          </label>
          <button
            disabled={off || !cue.volume}
            onClick={() => {
              void playCue(cue).catch(() => fail(true));
            }}
          >
            Preview
          </button>
          {error && <p role="alert">Couldn’t apply sound settings.</p>}
        </div>
      )}
    </div>
  );
}
export function Captures() {
  const [view, set] = useState<CaptureView>(),
    [error, fail] = useState(""),
    [filter, search] = useState("");
  const [queue, setQueue] = useState(false);
  const [help, showHelp] = useState(false);
  const expanded = help || view?.enabled === false;
  const seq = useRef(0);
  function load(command?: CaptureCommand, saved?: () => void) {
    const id = ++seq.current;
    void window.savant.captures(command).then(
      (v) => {
        saved?.();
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
        <SoundControl />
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
        The sound means you can scroll. Up to five captures stay in memory while
        processing. Disabling clears the queue. Nothing is uploaded or used for
        automatic valuation.
      </p>
      {error ? (
        <div role="alert">
          {error} <button onClick={() => load()}>Refresh</button>
        </div>
      ) : (
        view?.status &&
        !["Ready · Alt+5", "Disabled"].includes(view.status) && (
          <p role={view.status.includes("failed") ? "alert" : "status"}>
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
              <form
                key={JSON.stringify([
                  r.name,
                  r.base,
                  r.amount,
                  r.unit,
                  r.mods,
                  r.tiers,
                  r.quality,
                  r.corrupted,
                ])}
                onSubmit={(e) => {
                  e.preventDefault();
                  const details = e.currentTarget.closest("details");
                  const f = new FormData(e.currentTarget);
                  const get = (k: string) => (f.get(k) as string).trim();
                  load(
                    {
                      edit: r.id,
                      name: get("name"),
                      base: get("base"),
                      level: Number(get("level")),
                      unit: get("unit"),
                      amount: Number(get("amount")),
                      ...parseDescription(get("mods")),
                    },
                    () => {
                      if (details) details.open = false;
                    },
                  );
                }}
              >
                <div className="ask-fields">
                  <div className="ask-names">
                    <label>
                      Item name
                      <input name="name" required defaultValue={r.name} />
                    </label>
                    <label>
                      Base name
                      <input name="base" required defaultValue={r.base} />
                    </label>
                  </div>
                  <div className="ask-price">
                    <label>
                      iLvl
                      <input
                        type="number"
                        min="1"
                        max="100"
                        required
                        name="level"
                        defaultValue={r.level}
                      />
                    </label>
                    <label>
                      Price
                      <input
                        type="number"
                        min="0"
                        step="any"
                        required
                        name="amount"
                        defaultValue={r.amount}
                      />
                    </label>
                    <label>
                      Currency
                      <select name="unit" defaultValue={r.unit}>
                        {units.map((u) => (
                          <option key={u}>{u}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="ask-actions">
                    <button>Save review</button>
                    <button
                      type="button"
                      onClick={() => load({ remove: r.id })}
                    >
                      Remove
                    </button>
                  </div>
                </div>
                <label className="ask-description">
                  Item description
                  <textarea
                    name="mods"
                    spellCheck={false}
                    required
                    rows={Math.max(7, r.mods.length)}
                    defaultValue={description(r)}
                  />
                </label>
              </form>
            </details>
          ))}
        </>
      )}
    </div>
  );
}
