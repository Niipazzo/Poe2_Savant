import { coversInputs } from "./currencyService";
import { displayCurrency } from "./identities";
import { workerName } from "./release";
import { zeroWeight } from "./pools";
import { accepts, type Scoped } from "./gameContext";
import { routeBudget } from "./craftEvidence";
import { balance, same } from "./sessions";
import type { Search } from "./routes";
export type Target = {
  session?: string | undefined;
  id: string;
  goal: string;
  floor: number;
};
type Results = Expansion & { routes: Search };
import { useEffect, useMemo, useState } from "react";
import type { BenchState } from "./sessions";
import { usePriceDisplay } from "./PriceContext";
import {
  startTree,
  preferredGoal,
  openSlots,
  type State,
  type Expansion,
  type Config,
} from "./simulation";
const percent = (n: number | null) =>
  n === null
    ? "Unknown"
    : (n * 100).toLocaleString("en", { maximumFractionDigits: 4 }) + "%";
import { modifierLabel as groupName } from "./modifierLabel";
export function Simulation({
  data,
  saved,
  remember,
}: {
  data: BenchState;
  saved?: Target | undefined;
  remember: (target: Target) => void;
}) {
  const view = data.rollView!;
  const input = view.input;
  const display = usePriceDisplay();
  const groups = useMemo(
    () =>
      [
        ...new Set(
          input?.tiers
            .filter((t) => t.level <= input.level && !zeroWeight(t))
            .map((t) => t.group),
        ),
      ].sort(),
    [input],
  );
  const session = data.session && !data.session.closed ? data.session : null;
  const remaining = routeBudget(session, data.latest!);
  const budget = session ? balance(session) : null;
  const id = JSON.stringify([data.contextKey, session?.id ?? data.token]);
  const prior =
    saved && (saved.id === id || (session && saved.session === session.id))
      ? saved
      : null;
  const [goal, target] = useState(
    () =>
      view.goals?.personal?.group ??
      prior?.goal ??
      (session && same(session.current, data.latest!)
        ? session.target?.group
        : undefined) ??
      preferredGoal(
        groups,
        view.blocked,
        view.goals?.targets ?? view.fit?.targets,
      ),
  );
  const [floor, minimum] = useState(prior?.floor ?? 0);
  const missing = !!goal && !groups.includes(goal);
  const unavailable =
    !!view.goals?.reason ||
    missing ||
    (!!floor &&
      !input?.tiers.some(
        (t) =>
          t.group === goal &&
          t.level === floor &&
          t.level <= input.level &&
          !zeroWeight(t),
      ));

  const [history, travel] = useState<{ state: State; name: string }[]>([]);
  const [action, choose] = useState<string>();
  const [retry, again] = useState(0);
  const config = useMemo<Config>(
    () => ({
      view,
      goal,
      floor,
      ...(data.conversions ? { conversions: data.conversions } : {}),
      prices: { ...data.indicative, ...data.costs },
      uncertain: [
        ...Object.keys(data.indicative ?? {}),
        ...(data.rateWarnings ?? data.latest?.staleCosts ?? []),
      ],
      limit: 120,
    }),
    [data, view, goal, floor],
  );
  const state = useMemo(
    () => history.at(-1)?.state ?? startTree(config),
    [history, config],
  );
  const [page, show] = useState<Results>();
  const [error, fail] = useState("");
  const [filter, search] = useState("");
  const [size, more] = useState(12);
  const [cancel, abort] = useState(false);
  useEffect(() => {
    show(undefined);
    fail("");
    search("");
    more(12);
    if (unavailable || cancel || state.stop || session?.pending) return;
    let worker: Worker;
    try {
      worker = new Worker(new URL("./simulation.worker.ts", import.meta.url), {
        type: "module",
        name: workerName(),
      });
    } catch {
      fail("Simulation worker unavailable.");
      return;
    }
    const id = { key: data.contextKey ?? "", token: data.token };
    let active = true;
    const timer = setTimeout(() => {
      active = false;
      worker.terminate();
      fail("Time limit reached. Remaining outcomes unexplored.");
    }, 4000);
    worker.onmessage = (event: MessageEvent<Scoped<Results>>) => {
      if (!active || !accepts(id, event.data.id)) return;
      active = false;
      clearTimeout(timer);
      show(event.data.payload);
      worker.terminate();
    };
    worker.onerror = () => {
      if (!active) return;
      active = false;
      clearTimeout(timer);
      fail("Could not simulate this state.");
      worker.terminate();
    };
    worker.postMessage({ id, payload: { config, state, action, remaining } });
    return () => {
      active = false;
      clearTimeout(timer);
      worker.terminate();
    };
  }, [
    data.token,
    data.contextKey,
    config,
    state,
    action,
    cancel,
    retry,
    remaining,
    unavailable,
    session?.pending,
  ]);
  function go(path: typeof history) {
    travel(path);
    choose(undefined);
    abort(false);
    show(undefined);
  }
  function money(n: number | null, names: string[]) {
    return n === null
      ? "Unpriced"
      : (names.length &&
        (!coversInputs(config.conversions, names) ||
          data.stale ||
          names.some((n) => config.uncertain.includes(n)))
          ? "≈ "
          : "") + display.format(n);
  }
  if (session?.pending)
    return (
      <p>Confirm or ignore the pending scan in Session before replanning.</p>
    );
  if (!input) return <p>{view.reason}</p>;
  const picked = page?.action;
  const matching =
    page?.branches.filter((b) =>
      (b.label + " " + b.result).toLowerCase().includes(filter.toLowerCase()),
    ) ?? [];
  const open = (side: string) =>
    openSlots(state, input.category, side, input.rareSlots, input.states);
  return (
    <div className="bench-card simulation">
      <div className="simulation-controls">
        <label>
          Target modifier
          <select
            disabled={!!view.goals?.personal}
            value={goal}
            onChange={(e) => {
              remember({
                id,
                session: session?.id,
                goal: e.target.value,
                floor: 0,
              });
              target(e.target.value);
              minimum(0);
              go([]);
            }}
          >
            {missing && <option value={goal}>{goal} - unavailable</option>}
            {groups.map((g) => (
              <option key={g} value={g}>
                {groupName(g)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Minimum modifier level
          <select
            value={floor}
            onChange={(e) => {
              remember({
                id,
                session: session?.id,
                goal,
                floor: Number(e.target.value),
              });
              minimum(Number(e.target.value));
              go([]);
            }}
          >
            {unavailable && !!floor && (
              <option value={floor}>{floor} - unavailable</option>
            )}
            <option value={0}>Any level</option>
            {[
              ...new Set(
                input.tiers
                  .filter(
                    (t) =>
                      t.group === goal &&
                      t.level <= input.level &&
                      !zeroWeight(t) &&
                      t.level > 0,
                  )
                  .map((t) => t.level),
              ),
            ]
              .sort((a, b) => b - a)
              .map((n) => (
                <option key={n}>{n}</option>
              ))}
          </select>
        </label>
        <button disabled={!history.length} onClick={() => go([])}>
          Reset simulation
        </button>
      </div>
      <small>
        Preview only · {view.preview ? "Patch or league assumed. " : ""}No
        changes to your item or session. A partial hit is a lower-level roll in
        the target group.
      </small>
      {unavailable ? (
        <p role="status">
          Saved goal unavailable. Choose a new target or tier.
        </p>
      ) : (
        <div className="sim-columns">
          <div>
            <h3>
              {state.rarity} · {input.base} · iLvl {input.level}
            </h3>
            {state.installed.map((t, i) => (
              <div className="sim-roll" key={t.id}>
                <b>
                  {t.side[0]} · {t.label ?? t.name}
                </b>{" "}
                {state.original[i] ?? t.lines.join(" / ")}
                {state.marks.find((m) => m.index === i) && (
                  <strong>
                    {" "}
                    → {state.marks.find((m) => m.index === i)?.name}
                  </strong>
                )}
              </div>
            ))}
            {state.forced && (
              <div className="sim-roll">
                <b>{state.forced.side} · Essence</b> {state.forced.effect}
              </div>
            )}
            {state.hidden && (
              <p>
                Reserved {state.hidden.toLowerCase()} ·{" "}
                {state.echo ? "Echo used" : "unrevealed"}
              </p>
            )}
            {!state.stop?.includes("irreversible") && (
              <small>
                Open · {open("Prefix")} prefix / {open("Suffix")} suffix
              </small>
            )}
            <h3>Path · {money(state.spent, state.used)}</h3>
            <div>
              Chance of reaching this state · {state.estimated ? "≈ " : ""}
              {percent(state.mass)}
            </div>
            {state.used.length > 0 && <small>{state.used.join(" + ")}</small>}
            {page && (
              <div className="route-list">
                <h3>Alternative routes</h3>
                <small>
                  {budget && (
                    <>
                      {budget.remaining === null ? "Known spend" : "Spent"}{" "}
                      {budget.estimated ? "≈ " : ""}
                      {display.format(budget.spent)} ·{" "}
                    </>
                  )}
                  Session budget left {budget?.estimated ? "≈ " : ""}
                  {display.format(remaining)} · Stop costs {display.format(0)}
                </small>
                <small>{page.routes.reason}</small>
                {page.routes.paths.length > 0 && (
                  <small>
                    Path totals include simulated steps.{" "}
                    {page.routes.paths.some((p) => p.uncertain) ||
                    data.stale ||
                    budget?.estimated
                      ? "Manual Review · verify missing or estimated prices."
                      : ""}
                  </small>
                )}
                {page.routes.paths.map((path) => (
                  <button
                    type="button"
                    className="sim-back"
                    key={path.first}
                    onClick={() => {
                      search("");
                      if (action !== path.first) {
                        show(undefined);
                        choose(path.first);
                      }
                    }}
                  >
                    <b>
                      {money(path.cost, path.inputs)} ·{" "}
                      {path.guaranteed
                        ? "Guaranteed mod"
                        : path.steps.length === 1
                          ? "Direct"
                          : path.steps.length + " steps"}
                    </b>{" "}
                    {path.risk
                      ? "Random removal · any affix at risk"
                      : "Keeps current rolls"}
                    {path.floor > 0 &&
                      " · Mod level " + path.floor + "+ (exceptions possible)"}
                    <small>{path.steps.join(" → ")}</small>
                  </button>
                ))}
              </div>
            )}
            {history.map((h, k) => (
              <button
                key={k}
                className="sim-back"
                onClick={() => go(history.slice(0, k))}
              >
                ↶ Before {k + 1} · {h.name}
              </button>
            ))}
          </div>
          <div>
            {state.stop ? (
              <>
                <h3>{state.stop}</h3>
                {state.stop === "Stop · target reached" &&
                  history.length < 10 && (
                    <button
                      onClick={() =>
                        go([
                          ...history.slice(0, -1),
                          {
                            name: history.at(-1)!.name,
                            state: { ...state, stop: "" },
                          },
                        ])
                      }
                    >
                      Inspect other actions
                    </button>
                  )}
              </>
            ) : cancel || error ? (
              <>
                <p>{error || "Cancelled · remaining branches unexplored."}</p>
                <button
                  onClick={() => {
                    abort(false);
                    again((x) => x + 1);
                  }}
                >
                  Retry simulation
                </button>
              </>
            ) : !page ? (
              <button onClick={() => abort(true)}>Cancel simulation</button>
            ) : (
              <>
                <label>
                  Next action
                  <select
                    value={picked?.id ?? ""}
                    onChange={(e) => {
                      show(undefined);
                      choose(e.target.value);
                    }}
                  >
                    {page.actions.map((a) => (
                      <option key={a.id} value={a.id}>
                        {displayCurrency(view, a.name)} ·{" "}
                        {money(a.cost, a.inputs)}
                      </option>
                    ))}
                  </select>
                </label>
                {picked?.cost === null && (
                  <small>
                    Missing price ·{" "}
                    {picked.inputs
                      .filter((name) => !config.prices[name])
                      .join(", ")}
                  </small>
                )}
                {picked?.warning && <p>{picked.warning}</p>}
                {picked && picked.inputs.length > 1 && (
                  <small>{picked.inputs.join(" + ")}</small>
                )}
                {page.reason && <small>{page.reason}</small>}
                <small>
                  Unverified odds · {percent(page.unknown)} · Unexplored ·{" "}
                  {percent(page.unexplored)}
                </small>
                {page.branches.length > 6 && (
                  <input
                    aria-label="Filter results"
                    value={filter}
                    placeholder="Filter shown rolls, hits, partials or misses"
                    onChange={(e) => search(e.target.value)}
                  />
                )}
                <div className="sim-options">
                  {matching.slice(0, size).map((b, j) => (
                    <button
                      key={j}
                      onClick={() =>
                        go([...history, { state: b.state, name: picked!.name }])
                      }
                    >
                      <b>
                        {b.result} · {b.state.estimated ? "≈ " : ""}
                        {percent(b.state.mass)}
                      </b>{" "}
                      {b.label}
                      <small>{b.next}</small>
                    </button>
                  ))}
                </div>
                {!matching.length && <p>No matching outcomes.</p>}
                {matching.length > size && (
                  <button onClick={() => more(size + 20)}>More outcomes</button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
