import { Glance } from "./Advice";
import { useState } from "react";
import type { View } from "./actionPools";
import { rankNext } from "./craftWorkflows";
import { type Context } from "./nextCraft";
import { price, type Advice } from "./techniques";
import { PriceDisplay } from "./priceDisplay";
export function NextCraft({
  pin,
  view,
  advice,
  context,
}: {
  pin?: (key: string | null) => void;
  view: View;
  advice: Advice;
  context: Context;
}) {
  const [released, setReleased] = useState<boolean[]>([]);
  const { rolls, first, stop, options } = rankNext(
    view,
    advice,
    context,
    released,
  );
  const others = options.filter((o) => o !== first);
  return (
    <div className={view.preview ? "next-craft" : "magic-paths next-craft"}>
      {view.preview && !context.routePin ? (
        <Glance advice={advice} />
      ) : first ? (
        <>
          <strong>
            {first.row.label ?? first.row.name} · {price(first.row)}
          </strong>
          <div>
            {first.recipe.title} · {first.row.effect}
          </div>
          {first.warning && <div>{first.warning}</div>}
          <div>Rescan · {first.recipe.stop}</div>
        </>
      ) : (
        <strong>Keep unchanged · {stop}</strong>
      )}
      {pin && !context.routePin && first && (
        <button onClick={() => pin(first.key)}>Pin this route</button>
      )}
      {options.length > 0 && (
        <div>
          Profitability unverified ·{" "}
          {first?.row.stale || first?.row.warning
            ? "confirm prices first"
            : "odds unverified"}
        </div>
      )}
      {rolls.length > 0 && (
        <details>
          <summary>
            Protect {rolls.filter((_, i) => !released[i]).length}/{rolls.length}{" "}
            rolls · this scan
          </summary>
          {rolls.map((r, i) => (
            <label key={i}>
              <input
                type="checkbox"
                checked={!released[i]}
                onChange={() =>
                  setReleased(
                    rolls.map((_, j) =>
                      i === j ? !released[i] : !!released[j],
                    ),
                  )
                }
              />
              {r.text} · {r.reason}
            </label>
          ))}
        </details>
      )}
      {options.length > 0 && (
        <details>
          <summary>Compare · {others.length} alternatives</summary>
          <div>
            Keep unchanged · no spend ·{" "}
            {context.sale === null
              ? "no recent sell-now estimate"
              : new PriceDisplay(advice.rows[0]?.display).format(context.sale) +
                " estimated"}
          </div>
          {first && (
            <div>
              {first.recipe.goal} {first.row.detail}
            </div>
          )}
          {others.map((o) => (
            <div key={o.key}>
              <strong>
                {o.row.label ?? o.row.name} · {price(o.row)}
              </strong>{" "}
              {o.reason &&
                !o.reason.startsWith("Missing price") &&
                " · " + o.reason}
              <br />
              {o.row.effect} {o.warning}
              {pin && !context.routePin && (
                <button onClick={() => pin(o.key)}>Pin route</button>
              )}
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
