import type { Advice } from "./techniques";
import { useState } from "react";
type Option = Advice["rows"][number];
function price(row: Option) {
  return row.cost === null
    ? "Price unknown"
    : Number(row.cost.toPrecision(4)) + " Ex" + (row.stale ? " · stale" : "");
}
export function highlights(rows: Option[]) {
  const picks: Option[] = [];
  function pick(test: (x: Option) => boolean) {
    const entry = rows.find((x) => test(x) && !picks.includes(x));
    if (entry) picks.push(entry);
  }
  pick((x) => x.kind === "Guaranteed" && x.name.startsWith("Greater "));
  pick((x) => x.name === "Essence of the Body" || x.kind === "Quality");
  pick(
    (x) =>
      x.name === "Regal Orb" ||
      x.name === "Exalted Orb" ||
      x.name === "Orb of Transmutation",
  );
  for (const row of rows)
    if (picks.length < 3 && !picks.includes(row) && row.kind !== "Check")
      picks.push(row);
  return picks;
}
export function Glance({ advice }: { advice: Advice }) {
  const picks = highlights(advice.rows);
  const row = picks[0];
  const regal = picks.find((x) => x.name === "Regal Orb");
  if (!row || row.kind === "Removal")
    return (
      <div className="magic-paths">
        {row
          ? "Removal risks · review in Crafting"
          : (advice.limits[0] ?? "Check restrictions in Crafting")}
      </div>
    );
  return (
    <div className="magic-paths">
      {advice.preview ? "Preview" : "Option"} · {row.name} · {price(row)}
      <br />
      {row.effect}
      {row.kind === "Quality"
        ? " · Replaces other quality"
        : row.kind === "Guaranteed"
          ? " · Keeps current rolls"
          : ""}
      {regal && row.kind === "Guaranteed" && (
        <>
          <br />
          Regal Orb · {price(regal)} · random affix
        </>
      )}
    </div>
  );
}
function Line({ row }: { row: Option }) {
  return (
    <div className="technique">
      <div>
        <strong>{row.name}</strong>
        <b>{price(row)}</b>
      </div>
      <span>
        {row.kind} · {row.effect}
      </span>
      <small>{row.detail}</small>
      {row.inputs.length > 1 && (
        <small>
          Requires active omen{row.inputs.length > 2 ? "s" : ""}. Consumed on
          trigger only.{" "}
          {row.inputs
            .map((x) =>
              x.price === null ? "?" : Number(x.price.toPrecision(4)),
            )
            .join(" + ")}{" "}
          Ex
        </small>
      )}
    </div>
  );
}
export function Methods({ advice }: { advice: Advice }) {
  const [query, search] = useState("");
  const picks = highlights(advice.rows);
  const rest = advice.rows.filter((r) => !picks.includes(r));
  return (
    <div className="upgrade-options">
      <h3>Crafting options{advice.preview ? " · Preview" : ""}</h3>
      {advice.preview && (
        <small>Confirm patch and league before spending.</small>
      )}
      {picks.map((row) => (
        <Line row={row} key={row.name} />
      ))}
      {rest.length > 0 && (
        <details>
          <summary>More options · {rest.length}</summary>
          <input
            aria-label="Filter crafting options"
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Find an effect, currency or risk"
          />
          {rest
            .filter((r) =>
              [r.name, r.effect, r.detail, r.kind]
                .join(" ")
                .toLowerCase()
                .includes(query.trim().toLowerCase()),
            )
            .map((row) => (
              <Line row={row} key={row.name} />
            ))}
        </details>
      )}
      {advice.limits.length > 0 && (
        <details open={!advice.rows.length}>
          <summary>Restrictions</summary>
          {advice.limits.map((x) => (
            <small key={x}>{x}</small>
          ))}
        </details>
      )}
      {advice.rows.length > 0 && (
        <small>
          Assumes only the listed omens. Check active omens, then rescan with
          Alt+2 after one craft. Costs exclude resale value.
        </small>
      )}
    </div>
  );
}
