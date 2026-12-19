import { method, evaluateDraft } from "./returnWorkflow";
import type { Plan } from "./returnPlans";
import { workerName } from "./release";
import { blank, targetDefaults } from "./craftTargets";
import { accepts, type Scoped } from "./gameContext";
import { useEffect, useState } from "react";
import { type BenchState, type Operation, same } from "./sessions";
import { routeBudget } from "./craftEvidence";
import { usePriceDisplay } from "./PriceContext";
import type { Band } from "./comparables";
const pct = (n: number | null) =>
  n === null ? "Unknown" : Number(n.toFixed(2)) + "%";
import { modifierLabel as label } from "./modifierLabel";
type Picked = {
  group: string;
  label: string;
  method: string;
  hit: string;
  miss: string;
  recovered: string;
};
export type Draft = { key: string; rows: Picked[]; pin: string };
export function ReturnPanel({
  draft,
  setDraft,
  data,
  send,
}: {
  draft: Draft;
  setDraft: (d: Draft) => void;
  data: BenchState;
  send: (op: Operation) => void;
}) {
  const snap = data.latest!,
    context = data.next,
    view = data.rollView;
  const session = data.session && !data.session.closed ? data.session : null;
  const display = usePriceDisplay();
  const unit = snap.scope.accounting
    ? (display.rates.factors?.[snap.scope.accounting]?.label ??
      snap.scope.accounting)
    : "Ex";
  const money = (n: number | null) => display.format(n);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [status, setStatus] = useState("Checking eligible actions…");
  const key = JSON.stringify([
    data.contextKey,
    session?.id ?? context?.scanId,
    snap.item.itemText,
    snap.scope,
    snap.source,
  ]);
  const related = !session || (!session.pending && same(session.current, snap));
  const pinned = related ? session?.target : null;
  const selected =
    pinned?.group ?? (!session && draft.key === key ? draft.pin : "");
  useEffect(() => {
    setPlans([]);
    if (!view?.input || !related) {
      setStatus(view?.reason ?? "No supported modifier pool.");
      return;
    }
    setStatus("Checking eligible actions…");
    const worker = new Worker(new URL("./returns.worker.ts", import.meta.url), {
      type: "module",
      name: workerName(),
    });
    const id = { key: data.contextKey ?? "", token: data.token };
    let active = true;
    const timer = setTimeout(() => {
      active = false;
      worker.terminate();
      setStatus("Search incomplete · time limit.");
    }, 4000);
    worker.onmessage = (e: MessageEvent<Scoped<Plan[]>>) => {
      if (!active || !accepts(id, e.data.id)) return;
      active = false;
      clearTimeout(timer);
      setPlans(e.data.payload);
      setStatus(
        e.data.payload.length ? "" : "No verified upgrade for this item.",
      );
      worker.terminate();
    };
    worker.onerror = () => {
      if (!active) return;
      active = false;
      clearTimeout(timer);
      setStatus("No simulation available.");
      worker.terminate();
    };
    worker.postMessage({ id, payload: view });
    return () => {
      active = false;
      clearTimeout(timer);
      worker.terminate();
    };
  }, [view, related, data.token, data.contextKey]);
  const sale = context?.sale ?? null,
    band = context?.comparison?.current;
  const budget = routeBudget(session, snap);
  const groups = [...new Set(plans.map((p) => p.group))].sort();
  const rows =
    draft.key === key
      ? draft.rows
      : targetDefaults(
          groups,
          snap.item.category,
          pinned ? { ...blank, ...pinned } : null,
          view?.goals?.targets ?? view?.fit?.targets,
        );
  function change(i: number, update: Partial<Picked>) {
    setDraft({
      key,
      pin: selected,
      rows: rows.map((r, j) => (i === j ? { ...r, ...update } : r)),
    });
  }
  const { result, best, current, evaluated, uncertainPlan } = evaluateDraft(
    data,
    rows,
    plans,
    selected,
    budget,
  );
  function toggle(group: string, title: string) {
    if (session)
      send({ op: "target", target: group ? { group, label: title } : null });
    else {
      setDraft({ key, rows, pin: group });
    }
  }
  function range(b: Band) {
    return (
      money(b.low) +
      " – " +
      money(b.high) +
      " · median " +
      money(b.median) +
      " · " +
      b.count +
      " asks" +
      (b.wide ? " · wide spread" : "")
    );
  }
  if (!related)
    return (
      <p>
        Confirm the session item before comparing targets. Your previous choice
        is saved.
      </p>
    );
  return (
    <div className="bench-card returns-panel">
      <div className="market-line">
        <h2>Craft or stop?</h2>
        <button disabled={!selected} onClick={() => toggle("", "")}>
          {selected ? "Return to Auto" : "Auto"}
        </button>
      </div>
      <p>
        Sell now · {money(sale)}　 Remaining budget · {money(budget)}　 Minimum
        profit · {money(snap.policy.profit)}
      </p>
      {band && <p>Similar listings · {range(band)}</p>}
      {context?.comparison && (
        <details>
          <summary>Local asking prices · last 24 hours</summary>
          <small>
            Same base, item level within 5 and matching rolls within 10%. At
            least three distinct listings. Asking prices do not establish sale
            proceeds.
          </small>
          {!band && <small>Too few comparable listings for this item.</small>}
          {Object.entries(context.comparison.added).map(([k, b]) => (
            <p key={k}>
              With {k} · {range(b)}
            </p>
          ))}
        </details>
      )}
      <strong>
        {context?.block ||
          (sale === null
            ? "Manual Review · add a current sell-now estimate in Item prices."
            : current
              ? (selected ? "Pinned · " : "Best supported choice · ") +
                current.label
              : selected
                ? "Pinned target needs review."
                : result.rows.length &&
                    result.rows.every(
                      (r) => r.stats && !r.reason.includes("Review"),
                    )
                  ? sale >= snap.policy.trade
                    ? "Stop · sell now"
                    : "Stop · keep the item"
                  : "Manual Review · insufficient evidence for a ranking.")}
      </strong>
      {selected && best && best.group !== selected && (
        <p>Auto prefers {best.label}. Your pin stays selected.</p>
      )}
      {selected &&
        !groups.includes(selected) &&
        !status.startsWith("Checking") && (
          <p>
            Pinned target · {pinned?.label ?? label(selected)} ·{" "}
            {view?.blocked.includes(selected)
              ? "already present"
              : "unreachable in this pool"}
          </p>
        )}
      {status ? (
        <p>{status}</p>
      ) : (
        <>
          <small>
            Compare one added modifier per target. Enter estimated resale values
            in {unit} for this scan. Hit means any tier in the selected group.
            No odds are inferred from listings.
          </small>
          <div className="return-grid">
            {evaluated.map(
              (
                {
                  r,
                  id,
                  options,
                  plan,
                  cost,
                  threshold,
                  extra,
                  miss,
                  recovered,
                },
                i,
              ) => {
                const { stats, reason } = result.rows.find(
                  (row) => row.id === id,
                )!;
                const locked = selected === r.group;
                const similar = view?.input?.tiers
                  .filter((t) => t.group === r.group && t.lines.length === 1)
                  .map(
                    (t) =>
                      context?.comparison?.added[
                        t.lines[0]!.toLowerCase().replace(/\d+(?:\.\d+)?/g, "#")
                      ],
                  )
                  .find((b) => !!b);
                const field = (
                  k: "hit" | "miss" | "recovered",
                  title: string,
                ) => (
                  <label>
                    {title}
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="Unknown"
                      value={r[k]}
                      onChange={(e) =>
                        change(i, {
                          method: plan ? method(plan) : "",
                          [k]: e.target.value,
                        })
                      }
                    />
                  </label>
                );
                return (
                  <div key={id} className="return-row">
                    <div className="market-line">
                      <input
                        aria-label={"Target name " + (i + 1)}
                        maxLength={60}
                        disabled={locked}
                        value={r.label}
                        onChange={(e) => change(i, { label: e.target.value })}
                      />
                      <select
                        aria-label={"Modifier " + (i + 1)}
                        disabled={locked}
                        value={r.group}
                        onChange={(e) =>
                          change(i, {
                            ...blank,
                            group: e.target.value,
                            label: label(e.target.value),
                          })
                        }
                      >
                        {[...new Set([r.group, ...groups])].map((g) => (
                          <option
                            disabled={rows.some(
                              (other, j) => i !== j && other.group === g,
                            )}
                            key={g}
                            value={g}
                          >
                            {label(g)}
                          </option>
                        ))}
                      </select>
                      <button
                        disabled={locked || !r.label.trim()}
                        onClick={() => toggle(r.group, r.label.trim())}
                      >
                        {locked ? "Pinned" : "Pin"}
                      </button>
                    </div>
                    {!plan && (
                      <small>Unavailable · check the current item.</small>
                    )}
                    {plan && (
                      <>
                        <div className="market-line">
                          <select
                            aria-label={"Route " + (i + 1)}
                            value={method(plan)}
                            onChange={(e) =>
                              change(i, {
                                method: e.target.value,
                                hit: "",
                                miss: "",
                                recovered: "",
                              })
                            }
                          >
                            {options.map((p) => (
                              <option key={method(p)} value={method(p)}>
                                {method(p)}
                              </option>
                            ))}
                          </select>
                          <span>
                            {uncertainPlan(plan) ? "≈ " : ""}
                            {money(cost)}
                            {plan.recovery
                              ? " + " + money(extra) + " on miss"
                              : ""}
                          </span>
                        </div>
                        <small>
                          {plan.effect} ·{" "}
                          {plan.p === null
                            ? "Odds unknown"
                            : pct(plan.p * 100) + " initial hit"}
                          {sale !== null && cost !== null
                            ? " · Recover at least " +
                              money(sale + cost) +
                              " on a direct hit"
                            : ""}
                        </small>
                        {similar && (
                          <small>
                            With this stat, all tiers · {range(similar)}
                            {cost !== null && sale !== null && !similar.wide
                              ? " · Median ask less cost and sell-now " +
                                money(similar.median - cost - sale)
                              : ""}
                          </small>
                        )}
                        <div className="return-prices">
                          {field("hit", "Hit (" + unit + ")")}
                          {plan.p !== 1 && field("miss", "Miss (" + unit + ")")}
                          {plan.recovery &&
                            field("recovered", "Recovered (" + unit + ")")}
                        </div>
                        {threshold !== null && plan.p !== 1 && (
                          <p>Break-even hit rate · {pct(threshold * 100)}</p>
                        )}
                        {plan.recovery &&
                          miss !== null &&
                          recovered !== null &&
                          extra !== null && (
                            <p>
                              {recovered - extra > miss
                                ? "Recovery adds " +
                                  money(recovered - extra - miss)
                                : "Stop on miss · recovery does not improve the proceeds."}
                            </p>
                          )}
                        <strong>{reason || "Within profile"}</strong>
                        {stats && (
                          <small>
                            Expected value {money(stats.end)} · Spend{" "}
                            {money(stats.spend)} (max {money(stats.max)}) ·
                            Profit {money(stats.profit)} · ROI{" "}
                            {stats.roi === null ? "—" : pct(stats.roi)} ·
                            Success {pct(stats.success)} · Loss{" "}
                            {pct(stats.loss)}
                          </small>
                        )}
                      </>
                    )}
                  </div>
                );
              },
            )}
          </div>
        </>
      )}
    </div>
  );
}
