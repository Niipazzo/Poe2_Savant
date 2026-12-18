import { useEffect, useState } from "react";
import { rules, availability, exampleSource } from "./coverage";
import { currentPatch } from "./crafting";
import { exchangeLeague } from "./prices";
import type { BenchState } from "./sessions";
export function MechanicsPage() {
  const [data, setData] = useState<BenchState>();
  const [error, fail] = useState(false);
  const [query, search] = useState("");
  const [family, select] = useState("");
  const [status, filter] = useState("");
  const [eligible, only] = useState(false);
  useEffect(() => {
    let live = true;
    const off = window.savant.onBench((next) => {
      setData(next);
      fail(false);
    });
    void window.savant.bench().then(
      (next) => {
        if (live) setData((old) => old ?? next);
      },
      () => {
        if (live) fail(true);
      },
    );
    return () => {
      live = false;
      off();
    };
  }, []);
  const snap = data?.latest;
  const ctx = snap?.guide.context;
  const rows = rules
    .map((rule) => {
      const matched = data?.advice?.rows.find(
        (r) => r.kind !== "Check" && r.inputs.some((i) => i.name === rule.name),
      );
      if (matched && !data?.advice?.preview && !rule.action)
        return {
          rule,
          state: "Eligible",
          why: matched.name + " · " + matched.detail,
        };
      return { rule, ...availability(rule, snap) };
    })
    .filter(
      ({ rule: r, state }) =>
        (!family || r.family === family) &&
        (!status || status === r.status) &&
        (!eligible || state === "Eligible") &&
        [r.name, r.effect, r.requires, r.limit, r.family]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    );
  return (
    <div className="mechanics">
      <div className="mechanic-heading">
        <div>
          <h1>Crafting mechanics</h1>
          <small>
            {exchangeLeague} · Patch {currentPatch} · Revision 2
          </small>
        </div>
        <div className="mechanic-counts">
          {["Validated", "Partial", "Unsupported"].map((s) => (
            <button
              key={s}
              aria-pressed={status === s}
              onClick={() => filter(status === s ? "" : s)}
            >
              {rules.filter((r) => r.status === s).length} {s}
            </button>
          ))}
        </div>
      </div>
      <div className="mechanic-scan">
        {error ? (
          "Inspection unavailable"
        ) : snap && ctx ? (
          <>
            <strong data-rarity={snap.item.rarity}>{snap.item.name}</strong> ·{" "}
            {snap.item.rarity} · iLvl {snap.item.level} ·{" "}
            {ctx.league || "League unset"} · {ctx.patch || "Patch unset"}
            <br />
            {ctx.error ||
              (ctx.preview
                ? "Confirm patch and league before checking actions."
                : ctx.patch !== currentPatch
                  ? "No catalogue for this patch."
                  : snap.guide.issue ||
                    "Check active omens in game. Roll chances may be unknown.")}
          </>
        ) : (
          "Scan equipment with Alt+2 or paste an item in Crafting to check available actions."
        )}
      </div>
      <div className="mechanic-tools">
        <input
          type="search"
          aria-label="Search mechanics"
          placeholder="Search currencies, effects or requirements"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Mechanic family"
          value={family}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">All families</option>
          {[...new Set(rules.map((r) => r.family))].sort().map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        <button aria-pressed={eligible} onClick={() => only(!eligible)}>
          Eligible only
        </button>
        <button
          onClick={() => {
            search("");
            filter("");
            select("");
            only(false);
          }}
        >
          Clear
        </button>
      </div>
      <small>
        {rows.length} of {rules.length} mechanics · Coverage describes the rule.
        Review means Savant cannot confirm it for this item.
      </small>
      <div className="mechanic-list">
        {!rows.length && <p>No matches. Clear filters to see all mechanics.</p>}
        {rows.map(({ rule: r, state, why }) => (
          <details key={r.name}>
            <summary>
              <span>
                <b>{r.name}</b>
                <small>
                  {r.family} · {r.effect}
                </small>
              </span>
              <span data-state={r.status}>{r.status}</span>
              <span data-state={state}>{snap ? state : "—"}</span>
            </summary>
            <dl>
              <dt>Requires</dt>
              <dd>{r.requires}</dd>
              <dt>Current item</dt>
              <dd>{why}</dd>
              <dt>Limitations</dt>
              <dd>{r.limit}</dd>
              <dt>References</dt>
              <dd>
                <a target="_blank" rel="noreferrer" href={r.source}>
                  PoE2DB · {r.patch}
                </a>
                {r.action && (
                  <>
                    {" "}
                    ·{" "}
                    <a target="_blank" rel="noreferrer" href={exampleSource}>
                      Independent example
                    </a>
                  </>
                )}
              </dd>
            </dl>
          </details>
        ))}
      </div>
    </div>
  );
}
