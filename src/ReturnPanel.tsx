import { useEffect, useState } from "react";
import { type BenchState, type Operation, same, balance } from "./sessions";
import { routeBudget } from "./craftEvidence";
import { usePriceDisplay } from "./PriceContext";
import { rank, breakEven } from "./returns";
import { outcomeTree, type Plan } from "./returnPlans";
import type { Band } from "./comparables";
const pct = (n: number | null) =>
  n === null ? "Unknown" : Number(n.toFixed(2)) + "%";
const moneyInput = (s: string) =>
  s.trim() && Number.isFinite(+s) && +s >= 0 && +s <= 1e12 ? +s : null;
import { modifierLabel as label } from "./modifierLabel";
type Picked = {
  group: string;
  label: string;
  method: string;
  hit: string;
  miss: string;
  recovered: string;
};
const blank = {
  group: "",
  label: "",
  method: "",
  hit: "",
  miss: "",
  recovered: "",
};
const method = (p: Plan) => p.name + (p.recovery ? " → " + p.recovery : "");
function defaults(
  groups: string[],
  helmet: boolean,
  pinned: typeof blank | null,
) {
  const chosen = helmet
    ? ["LocalEnergyShieldPercent", "IncreasedLife", "IncreasedMana"]
    : ["MovementVelocity", "IncreasedLife", "IncreasedMana"];
  const usable = [
    ...new Set([...chosen.filter((g) => groups.includes(g)), ...groups]),
  ].slice(0, 3);
  const rows = usable.map((group) => ({
    ...blank,
    group,
    label:
      helmet && group === "LocalEnergyShieldPercent"
        ? "Pure ES"
        : helmet && group === "IncreasedLife"
          ? "Hybrid Life / ES"
          : label(group),
  }));
  if (pinned)
    return [pinned, ...rows.filter((r) => r.group !== pinned.group)].slice(
      0,
      3,
    );
  return rows;
}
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
  const money = (n: number | null) => display.format(n);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [status, setStatus] = useState("Checking eligible actions…");
  const key = JSON.stringify([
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
    });
    const timer = setTimeout(() => {
      worker.terminate();
      setStatus("Search incomplete · time limit.");
    }, 4000);
    worker.onmessage = (e: MessageEvent<Plan[]>) => {
      clearTimeout(timer);
      setPlans(e.data);
      setStatus(e.data.length ? "" : "No verified upgrade for this item.");
      worker.terminate();
    };
    worker.onerror = () => {
      clearTimeout(timer);
      setStatus("No simulation available.");
      worker.terminate();
    };
    worker.postMessage(view);
    return () => {
      clearTimeout(timer);
      worker.terminate();
    };
  }, [view, related]);
  const sale = context?.sale ?? null,
    band = context?.comparison?.current;
  const budget = routeBudget(session, snap);
  const groups = [...new Set(plans.map((p) => p.group))].sort();
  const rows =
    draft.key === key
      ? draft.rows
      : defaults(
          groups,
          snap.item.category === "Helmets",
          pinned ? { ...blank, ...pinned } : null,
        );
  function change(i: number, update: Partial<Picked>) {
    setDraft({
      key,
      pin: selected,
      rows: rows.map((r, j) => (i === j ? { ...r, ...update } : r)),
    });
  }
  const prices = { ...data.indicative, ...data.costs };
  const quote = (n: string) => prices[n] ?? null;
  const uncertain = (n: string) =>
    !!data.indicative?.[n] || data.rateWarnings?.includes(n) || data.stale;
  const evaluated = rows.map((r, i) => {
    const options = plans
      .filter((p) => p.group === r.group)
      .sort(
        (a, b) =>
          Number(!!uncertain(a.name)) - Number(!!uncertain(b.name)) ||
          Number(b.p === 1) - Number(a.p === 1) ||
          (quote(a.name) ?? Infinity) - (quote(b.name) ?? Infinity),
      );
    const plan = r.method
      ? options.find((p) => method(p) === r.method)
      : options[0];
    const cost = plan ? quote(plan.name) : null,
      extra = plan?.recovery ? quote(plan.recovery) : 0;
    const hit = moneyInput(r.hit),
      miss = moneyInput(r.miss),
      recovered = moneyInput(r.recovered);
    const tree = plan
      ? outcomeTree(plan, cost, hit, miss, extra, recovered)
      : null;
    const tentative = !!(
      !plan?.verified ||
      uncertain(plan.name) ||
      (plan.recovery && uncertain(plan.recovery)) ||
      context?.block ||
      context?.saleUncertain ||
      (session && balance(session).estimated)
    );
    const netMiss = plan?.recovery
      ? miss !== null && recovered !== null && extra !== null
        ? Math.max(miss, recovered - extra)
        : null
      : miss;
    const threshold =
      sale !== null && cost !== null && hit !== null && netMiss !== null
        ? breakEven(sale, cost, hit, netMiss)
        : null;
    return {
      id: String(i),
      tree,
      uncertain: tentative,
      r,
      options,
      plan,
      cost,
      extra,
      threshold,
      miss,
      recovered,
    };
  });
  const pinnedIndex = selected
    ? String(rows.findIndex((r) => r.group === selected))
    : "";
  const result = rank(sale ?? NaN, evaluated, snap.policy, budget, pinnedIndex);
  const best = result.best === null ? null : rows[Number(result.best)];
  const current =
    result.selected === null ? null : rows[Number(result.selected)];
  function toggle(group: string, title: string) {
    if (session)
      send({ op: "target", target: group ? { group, label: title } : null });
    else {
      setDraft({ key, rows, pin: group });
    }
  }
  function evidence(label: string, b: Band) {
    return (
      <details key={label}>
        <summary>
          {label} · {range(b)}
        </summary>
        <small>Closest matches first · original ask → capture value</small>
        {b.examples.map((e, i) => (
          <div key={i}>
            {e.amount} {e.unit} → {Number(e.price.toFixed(2))} Ex ·{" "}
            {new Date(e.at).toLocaleString()}{" "}
            {e.shown != null &&
              e.matched != null &&
              " · " + e.shown + " shown of " + e.matched}
          </div>
        ))}
      </details>
    );
  }
  function range(b: Band) {
    if (b.wide) return "Manual Review · " + b.count + " asks span more than 2×";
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
            Only captured results count. Search filters and sorting can skew
            prices. These are asks, not sales. Same base, within 5 item levels,
            at least 3 distinct listings per group.
          </small>
          {band ? (
            evidence("Matching rolls within 10%", band)
          ) : (
            <p>Manual Review · too few close matches.</p>
          )}
          {context.comparison.nearby &&
            evidence(
              "Other rolls within 20% and one tier",
              context.comparison.nearby,
            )}
          {Object.entries(context.comparison.added).map(([k, b]) =>
            evidence("With " + k, b),
          )}
          {context.comparison.previous &&
            evidence("Previous 24 hours", context.comparison.previous)}
          {context.comparison.validation && (
            <p>
              {context.comparison.validation.within} of{" "}
              {context.comparison.validation.count} new asks fell within the
              previous range.
            </p>
          )}{" "}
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
            in Ex for this scan. Hit means any tier in the selected group. No
            odds are inferred from listings.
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
                            {uncertain(plan.name) ? "≈ " : ""}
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
                          {field("hit", "Hit (Ex)")}
                          {plan.p !== 1 && field("miss", "Miss (Ex)")}
                          {plan.recovery &&
                            field("recovered", "Recovered (Ex)")}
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
