import { useState } from "react";
import { weight, type Tier } from "./pools";
import {
  actionPool,
  initialAction,
  chance,
  rolls,
  legalPrograms,
  type Odds,
  type View,
} from "./actionPools";
import type { Variant } from "./crafting";

import { modifierLabel as label } from "./modifierLabel";
function reach(t: Tier, n: number) {
  const b = t.bounds[0];
  return !b || t.bounds.length !== 1 || !b.every(Number.isFinite)
    ? "Roll range unclear"
    : n > Math.max(...b)
      ? "Below target"
      : n <= Math.min(...b)
        ? "Meets target if rolled"
        : "May meet target";
}
function percent(o: Odds) {
  if (o.value === null) return "Unknown";
  const pct = o.value * 100;
  return (
    o.kind +
    " · " +
    (pct > 0 && pct < 0.01
      ? "<0.01"
      : pct > 99.99 && pct < 100
        ? ">99.99"
        : Number(pct.toFixed(2))) +
    "%"
  );
}
function Inspector({ pool, bench }: { pool: View; bench: boolean }) {
  const input = pool.input!;
  const [selected, choose] = useState<string>(
    initialAction(input.rarity, input.occupied.Prefix + input.occupied.Suffix),
  );
  const [variant, setVariant] = useState<Variant>("Base");
  const [search, filter] = useState("");
  const [group, target] = useState("");
  const [minimum, threshold] = useState("");
  const custom = legalPrograms(pool)
    .filter((a) => a.id === a.program.id && !a.program.rescan)
    .map((a) => a.program);
  const list = [
    ...rolls.filter(
      (r) =>
        !pool.actions || pool.actions.some((a) => a.id === "action:" + r.id),
    ),
    ...custom,
  ].filter((r) => r.from === input.rarity);
  const rule = list.find((r) => r.id === selected) ?? list[0];
  if (!rule) return <p>No available addition for this item.</p>;
  const action = rule.id;
  const roll = actionPool(pool, action, variant);
  const groups = [...new Set(input.tiers.map((t) => t.group))].sort();
  const match = (t: Tier) =>
    (!group || t.group === group) &&
    [t.name, label(t.group), ...t.lines, ...t.tags]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase());
  const term = search.trim().toLowerCase();
  const denied = input.denied.filter(
    (d) =>
      (!group || group === d.group) &&
      (!term ||
        [label(d.group), ...d.names].join(" ").toLowerCase().includes(term)),
  );
  const chosen = group || groups[0] || "";
  const odds = chance(
    roll,
    chosen,
    undefined,
    minimum.trim() ? Number(minimum) : undefined,
  );
  const excluded = roll.excluded.filter((x) => match(x.tier));
  const uncertain = roll.uncertain.filter(match);
  return (
    <>
      <div className="roll-picks">
        {list.map((r) => (
          <button
            key={r.id}
            aria-pressed={action === r.id}
            onClick={() => choose(r.id)}
          >
            {r.name.replace("Orb of ", "").replace(" Orb", "")}
          </button>
        ))}
      </div>
      <div className="roll-picks">
        {!custom.includes(rule as (typeof custom)[number]) &&
          (["Base", "Greater", "Perfect"] as const).map((v) => (
            <button
              key={v}
              aria-pressed={variant === v}
              onClick={() => setVariant(v)}
            >
              {v}
            </button>
          ))}
      </div>
      <b>
        {rule.from} → {rule.to} ·{" "}
        {roll.floor ? "Mod level " + roll.floor + "+" : "No tier floor"}
      </b>
      {roll.reason ? (
        <p className="disputed">{roll.reason}</p>
      ) : (
        <>
          <div>
            Before roll · {roll.open.Prefix} prefix / {roll.open.Suffix} suffix
            slots open
          </div>
          <small>
            One addition · no omens. Counts describe tiers, not chances.
          </small>
          {bench && (
            <>
              <input
                type="search"
                aria-label="Filter modifier tiers"
                placeholder="Find a name, stat or tag"
                value={search}
                onChange={(e) => filter(e.target.value)}
              />
              <select
                aria-label="Target modifier"
                value={group}
                onChange={(e) => {
                  target(e.target.value);
                  threshold("");
                  filter("");
                }}
              >
                <option value="">All modifier groups</option>
                {groups.map((g) => (
                  <option key={g} value={g}>
                    {label(g)}
                  </option>
                ))}
              </select>
              {group && (
                <input
                  aria-label="Minimum target roll"
                  type="number"
                  step="any"
                  placeholder="Minimum roll (optional)"
                  value={minimum}
                  onChange={(e) => threshold(e.target.value)}
                />
              )}
            </>
          )}
          <div className="roll-odds">
            {group
              ? label(group) + " · " + percent(odds)
              : "Odds · " + (odds.value === null ? "Unknown" : "See tiers")}
            <small>{odds.reason}</small>
          </div>
          {(["Prefix", "Suffix"] as const).map((side) => {
            const list = roll.rows.filter((t) => t.side === side && match(t));
            return list.length ? (
              <details key={side}>
                <summary>
                  {side} · {list.length} tiers
                </summary>
                {list.map((t) => (
                  <div key={t.id} className="tier-row">
                    <strong>
                      {t.name} · iLvl {t.level}+
                    </strong>
                    <div>{t.lines.join(" / ")}</div>
                    {group && minimum.trim() && (
                      <strong>{reach(t, Number(minimum))}</strong>
                    )}
                    <small>
                      {label(t.group)} · {t.tags.join(", ")} · Weight{" "}
                      {weight(t.weight)}
                    </small>
                    <small>
                      {percent(
                        chance(roll, t.group, undefined, undefined, t.id),
                      )}{" "}
                      · {t.rules.find(([key]) => input.tags.includes(key))?.[0]}{" "}
                      tag · open {side.toLowerCase()} · group free
                    </small>
                  </div>
                ))}
              </details>
            ) : null;
          })}
          {uncertain.length > 0 && (
            <details>
              <summary>
                Floor exceptions unverified · {uncertain.length}
              </summary>
              <small>
                Below the floor. A modifier type can survive if all its tiers
                would disappear. Type mapping is unverified.
              </small>
              {uncertain.map((t) => (
                <div className="tier-row" key={t.id}>
                  {t.name} · iLvl {t.level} · {t.lines.join(" / ")}
                </div>
              ))}
            </details>
          )}
          <details>
            <summary>Excluded · {excluded.length} tiers</summary>
            {excluded.map(({ tier: t, reason }) => (
              <div key={t.id} className="tier-row">
                {t.name} · {label(t.group)}
                <small>{reason}</small>
              </div>
            ))}
          </details>
          {denied.length > 0 && (
            <details>
              <summary>Spawn tag exclusions · {denied.length} groups</summary>
              <small>Item tags · {input.tags.join(", ")}</small>
              {denied.map((d) => (
                <div className="tier-row" key={d.group + d.reason}>
                  {label(d.group)} · {d.reason}
                  <small>{d.names.join(", ")}</small>
                </div>
              ))}
            </details>
          )}
          {!denied.length &&
            !excluded.length &&
            !uncertain.length &&
            !roll.rows.some(match) && (
              <small>
                No matching tiers in this reference. Coverage may be incomplete.
              </small>
            )}
        </>
      )}
    </>
  );
}
export function PoolDetails({
  pool,
  bench = false,
}: {
  pool: View;
  bench?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="pool roll-panel"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        Modifier pool · {pool.input ? "Check an action" : "Check eligibility"}
      </summary>
      {open && (
        <>
          {pool.preview && (
            <p className="disputed">
              Preview only · Patch or league unconfirmed
            </p>
          )}
          <small>{pool.context}</small>
          {pool.input ? (
            <Inspector pool={pool} bench={bench} />
          ) : (
            <p>{pool.reason}</p>
          )}
          {pool.revision && (
            <details>
              <summary>Source and revision</summary>
              <small>
                {pool.source} · {pool.revision} · {pool.checked} · {pool.reuse}
              </small>
            </details>
          )}
        </>
      )}
    </details>
  );
}
