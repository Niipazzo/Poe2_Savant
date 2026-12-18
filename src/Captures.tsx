import { useEffect, useState, useRef } from "react";
import {
  reviewState,
  units,
  type CaptureView,
  type CaptureCommand,
} from "./capture";
export function Captures() {
  const [view, set] = useState<CaptureView>(),
    [error, fail] = useState(false),
    [filter, search] = useState("");
  const [queue, setQueue] = useState(false);
  const seq = useRef(0);
  function load(command?: CaptureCommand) {
    const id = ++seq.current;
    void window.savant.captures(command).then(
      (v) => {
        if (id === seq.current) {
          set(v);
          fail(false);
        }
      },
      () => fail(true),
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
    <section className="captures">
      <h1>Market Capture</h1>
      <p>
        Alt+5 reads the visible English market once while PoE2 is focused. Use
        it only with Search Results open. Local OCR saves asking prices, item
        details and visible filters. Images are discarded. No uploads or
        automatic valuation.
      </p>
      {error && (
        <p role="alert">
          Couldn’t read or save market observations. Check edited fields and
          retry.
        </p>
      )}
      {view && (
        <>
          <div className="market-line">
            <button onClick={() => load({ enable: !view.enabled })}>
              {view.enabled ? "Disable Alt+5" : "Enable Alt+5 for this session"}
            </button>
            <span role="status">{view.status}</span>
            <input
              aria-label="Filter asks"
              placeholder="Find item or modifier"
              value={filter}
              onChange={(e) => search(e.target.value)}
            />
          </div>
          <div className="market-line">
            <div className="segments">
              <button aria-pressed={!queue} onClick={() => setQueue(false)}>
                All asks · {all.length}
              </button>
              <button aria-pressed={queue} onClick={() => setQueue(true)}>
                Review · {pending.length}
              </button>
            </div>
            <p>Visible filters only · Hidden conditions unknown</p>
          </div>
          {queue && !rows.length && (
            <p>
              {pending.length ? "No matching reviews" : "Review queue empty"}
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
    </section>
  );
}
