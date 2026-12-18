import { alternativeReason } from "./craftTargets";
import { PriceDisplay } from "./priceDisplay";
import { price, type Advice } from "./techniques";
import { useState } from "react";
type Option = Advice["rows"][number];
export function highlights(rows: Option[], rules?: Advice["alternatives"]) {
  if (rules) rows = rows.filter((x) => !alternativeReason(x.name, rules));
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
  pick((x) => x.name === "Orb of Annulment + Omen of Light");
  for (const row of rows)
    if (picks.length < 3 && !picks.includes(row) && row.kind !== "Check")
      picks.push(row);
  return picks;
}
export function Glance({ advice }: { advice: Advice }) {
  const picks = highlights(advice.rows, advice.alternatives);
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
function Line({ row, detailed }: { row: Option; detailed: boolean }) {
  return (
    <div className="technique">
      <div>
        <strong>{row.name}</strong>
        <b>{price(row)}</b>
      </div>
      <span>
        {detailed && row.kind + " · "}
        {row.effect}
      </span>
      {detailed ? (
        <small>{row.detail}</small>
      ) : row.caution ? (
        <small className="risk-note">{row.caution}</small>
      ) : row.kind === "Removal" ? (
        <small className="risk-note">{row.detail}</small>
      ) : null}
      {detailed && row.inputs.length > 1 && (
        <small>
          Requires active omen{row.inputs.length > 2 ? "s" : ""}. Consumed on
          trigger only.{" "}
          {row.inputs
            .map((x) =>
              x.price === null
                ? "?"
                : new PriceDisplay(row.display).format(x.price),
            )
            .join(" + ")}
        </small>
      )}
    </div>
  );
}
export function Methods({
  advice,
  detailed,
}: {
  advice: Advice;
  detailed: boolean;
}) {
  const [query, search] = useState("");
  const picks = highlights(advice.rows, advice.alternatives).slice(0, 3);
  const rows = detailed
    ? [...picks, ...advice.rows.filter((r) => !picks.includes(r))].filter((r) =>
        [r.name, r.effect, r.detail, r.kind]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      )
    : picks;
  return (
    <div className="upgrade-options">
      {advice.preview && (
        <small>Preview · Confirm patch and league before spending.</small>
      )}
      {detailed && advice.rows.length > 0 && (
        <input
          aria-label="Filter crafting options"
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder="Find an effect, currency or risk"
        />
      )}
      {!rows.length && (
        <p>
          {detailed && query.trim()
            ? "No matching options."
            : advice.limits[0] || "No verified options for this scan."}
        </p>
      )}
      {rows.map((row) => (
        <Line row={row} key={row.name} detailed={detailed} />
      ))}
      {detailed && advice.limits.length > 0 && (
        <details>
          <summary>Restrictions</summary>
          {advice.limits.map((x) => (
            <small key={x}>{x}</small>
          ))}
        </details>
      )}
      {detailed && advice.rows.length > 0 && (
        <small>
          Check active omens and rescan after one action. Costs exclude resale
          value.
        </small>
      )}
    </div>
  );
}
