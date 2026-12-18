import { useEffect, useMemo, useState } from "react";
import type { BenchState } from "./sessions";
import { usePriceDisplay } from "./PriceContext";
import {
  startTree,
  type State,
  type Expansion,
  type Config,
} from "./simulation";
const percent = (n: number | null) =>
  n === null
    ? "Unknown"
    : (n * 100).toLocaleString("en", { maximumFractionDigits: 4 }) + "%";
const groupName = (s: string) => s.replace(/([a-z])([A-Z])/g, "$1 $2");
export function Simulation({ data }: { data: BenchState }) {
  const view = data.rollView!;
  const input = view.input;
  const display = usePriceDisplay();
  const groups = useMemo(
    () =>
      [
        ...new Set(
          input?.tiers
            .filter((t) => t.level <= input.level)
            .map((t) => t.group),
        ),
      ].sort(),
    [input],
  );
  const [goal, target] = useState(
    () =>
      groups.find(
        (g) =>
          !view.blocked.includes(g) &&
          [
            "MovementVelocity",
            "IncreasedLife",
            "LocalEnergyShieldPercent",
          ].includes(g),
      ) ??
      groups[0] ??
      "",
  );
  const [floor, minimum] = useState(0);
  const [history, travel] = useState<{ state: State; name: string }[]>([]);
  const [action, choose] = useState<string>();
  const [retry, again] = useState(0);
  const config = useMemo<Config>(
    () => ({
      view,
      goal,
      floor,
      prices: { ...data.indicative, ...data.costs },
      uncertain: [
        ...Object.keys(data.indicative ?? {}),
        ...(data.latest?.staleCosts ?? []),
      ],
      limit: 120,
    }),
    [data, view, goal, floor],
  );
  const state = useMemo(
    () => history.at(-1)?.state ?? startTree(config),
    [history, config],
  );
  const [page, show] = useState<Expansion>();
  const [error, fail] = useState("");
  const [filter, search] = useState("");
  const [size, more] = useState(12);
  const [cancel, abort] = useState(false);
  useEffect(() => {
    show(undefined);
    fail("");
    search("");
    more(12);
    if (cancel || state.stop) return;
    let worker: Worker;
    try {
      worker = new Worker(new URL("./simulation.worker.ts", import.meta.url), {
        type: "module",
      });
    } catch {
      fail("Simulation worker unavailable.");
      return;
    }
    const timer = setTimeout(() => {
      worker.terminate();
      fail("Time limit reached. Remaining outcomes unexplored.");
    }, 4000);
    worker.onmessage = (event: MessageEvent<Expansion>) => {
      clearTimeout(timer);
      show(event.data);
      worker.terminate();
    };
    worker.onerror = () => {
      clearTimeout(timer);
      fail("Could not simulate this state.");
      worker.terminate();
    };
    worker.postMessage({ config, state, action });
    return () => {
      clearTimeout(timer);
      worker.terminate();
    };
  }, [config, state, action, cancel, retry]);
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
        (data.stale || names.some((n) => config.uncertain.includes(n)))
          ? "≈ "
          : "") + display.format(n);
  }
  if (!input) return <p>{view.reason}</p>;
  const picked = page?.action;
  const matching =
    page?.branches.filter((b) =>
      (b.label + " " + b.result).toLowerCase().includes(filter.toLowerCase()),
    ) ?? [];
  const cap =
    state.rarity === "Magic" ? 1 : input.category === "Jewels" ? 2 : 3;
  const open = (side: string) =>
    cap -
    state.installed.filter((t) => t.side === side).length -
    Number(state.hidden === side);
  return (
    <div className="bench-card simulation">
      <div className="simulation-controls">
        <label>
          Target modifier
          <select
            value={goal}
            onChange={(e) => {
              target(e.target.value);
              minimum(0);
              go([]);
            }}
          >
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
              minimum(Number(e.target.value));
              go([]);
            }}
          >
            <option value={0}>Any level</option>
            {[
              ...new Set(
                input.tiers
                  .filter(
                    (t) =>
                      t.group === goal && t.level <= input.level && t.level > 0,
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
      <div className="sim-columns">
        <div>
          <h3>
            {state.rarity} · {input.base} · iLvl {input.level}
          </h3>
          {state.installed.map((t, i) => (
            <div className="sim-roll" key={t.id}>
              <b>
                {t.side[0]} · {t.name}
              </b>{" "}
              {input.installed.includes(t)
                ? input.original[input.installed.indexOf(t)]
                : t.lines.join(" / ")}
              {state.marks.find((m) => m.index === i) && (
                <strong>
                  {" "}
                  → {state.marks.find((m) => m.index === i)?.name}
                </strong>
              )}
            </div>
          ))}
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
                      {a.name} · {money(a.cost, a.inputs)}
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
                Unknown probability · {percent(page.unknown)} · Unexplored ·{" "}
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
    </div>
  );
}
