import type { ScreenProps } from "./main";
import { Panel, Verdict } from "../../../packages/ui";
export function Crafting({ state: s }: ScreenProps) {
  const r = s.result;
  if (!r)
    return (
      <p>
        {s.pending ? "Evaluating…" : "Inspect an item to explore crafting."}
      </p>
    );
  const sim = r.simulation;
  return (
    <>
      <Panel title={r.name}>
        <div className="stack">
          <Verdict value={r.verdict} reason={r.reason} />
          <p>{r.stop}</p>
          <div className="grid">
            <div>
              <h3>Build fit</h3>
              {r.fit.join(", ") || "No match"}
            </div>
            <div>
              <h3>Strategy</h3>
              {r.strategy || "No strategy"}
              <p>{r.recipes.join(", ") || "No matching recipe"}</p>
            </div>
            <div>
              <h3>Targets</h3>
              {r.targets.map((t) => (
                <p key={t.group}>
                  {t.group} · {t.weight}
                </p>
              ))}
            </div>
          </div>
          {r.restrictions.map((x, i) => (
            <p key={i}>{x}</p>
          ))}
        </div>
      </Panel>
      <Panel title="Compare plans">
        <div className="stack">
          {!r.plans.length && <p>No priced plan</p>}
          {r.plans.map((p) => (
            <article key={p.id}>
              <strong>
                {p.name} {p.id === r.action && " · Selected"}
              </strong>
              <p>{p.inputs.join(" + ")}</p>
              <p>
                First {p.formatted.cost} · Expected {p.formatted.expected} ·
                Maximum {p.formatted.maximum}
              </p>
              <p>
                Profit {p.formatted.profit} · Loss probability{" "}
                {p.loss ?? "Unknown"}
              </p>
              <p>{p.reason}</p>
              {p.recovery && (
                <p>
                  Recovery · {p.recovery.tier} · {p.recovery.name} ·{" "}
                  {p.recovery.inputs.join(" + ")}
                </p>
              )}
            </article>
          ))}
          {r.routes.map((x) => (
            <p key={x.key}>
              {x.reason} {x.warning}
            </p>
          ))}
        </div>
      </Panel>
      <Panel title="Possible outcomes">
        {sim ? (
          <div className="stack">
            <strong>
              {sim.id} · {sim.cost ?? "Unknown cost"} {r.unit}
            </strong>
            <p>{sim.reason}</p>
            {sim.branches.map((x, i) => (
              <div className="fact" key={i}>
                <small>Probability {x.mass ?? "unknown"}</small>
                <p>
                  {x.rarity} · {x.result} · {x.stop}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p>Simulation unavailable. Probabilities unknown.</p>
        )}
      </Panel>
      <Panel title="Action details">
        <div className="stack">
          {!r.options.length && <p>No available actions</p>}
          {r.options.map((x) => (
            <details key={x.id}>
              <summary>
                {x.name} · {x.cost ?? "Unknown cost"} {r.unit}
              </summary>
              <p>
                {x.inputs.join(" + ")} · {x.effect}
              </p>
              <p>{x.detail}</p>
            </details>
          ))}
        </div>
      </Panel>
    </>
  );
}
