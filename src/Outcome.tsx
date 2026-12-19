import { displayCurrency } from "./identities";
import { usePriceDisplay } from "./PriceContext";
import { useState } from "react";
import { cost } from "./actionPrograms";
import {
  previewActions,
  preview,
  tiered,
  type Step,
  type Selection,
} from "./preview";
import type { Snapshot } from "./sessions";
import { selectedProgram, initialAction, type View } from "./actionPools";

export function Outcome({ snap, view }: { snap: Snapshot; view: View }) {
  const display = usePriceDisplay();
  const input = view.input;
  const available = previewActions(view);
  const [selected, choose] = useState<Step>(
    initialAction(snap.item.rarity, input?.installed.length ?? 0),
  );
  const [sel, set] = useState<Selection>({});
  const [filter, search] = useState("");
  const reset = (next: Selection) => {
    set(next);
    search("");
  };
  const step = available.find((a) => a.id === selected)?.id ?? available[0]?.id;
  if (!step) return null;
  const p = preview(view, step, sel);
  const names = selectedProgram(view, step, sel.variant)?.inputs.map(
    (i) => i.name,
  ) ?? [p.currency];
  const price = cost(names, snap.costs);
  const ids = sel.ids ?? [];
  const choices = p.choices.filter((t) =>
    [t.name, t.group, t.side, ...t.lines, ...t.tags]
      .join(" ")
      .toLowerCase()
      .includes(filter.trim().toLowerCase()),
  );
  return (
    <details className="outcome">
      <summary>Explore a currency outcome</summary>
      <small>
        Single action · no omens · no changes saved.{" "}
        {view.preview ? "Patch or league assumed. " : ""}
        {view.context}
      </small>
      <label>
        Currency
        <select
          value={step}
          onChange={(e) => {
            choose(e.target.value);
            reset({});
          }}
        >
          {available.map((a) => (
            <option key={a.id} value={a.id}>
              {displayCurrency(view, a.name)}
            </option>
          ))}
        </select>
      </label>
      {tiered(step) && (
        <div className="roll-picks">
          {(["Base", "Greater", "Perfect"] as const).map((v) => (
            <button
              type="button"
              key={v}
              aria-pressed={(sel.variant ?? "Base") === v}
              onClick={() => reset({ variant: v })}
            >
              {v}
            </button>
          ))}
        </div>
      )}
      {input && p.selectRemoval && p.before.length > 1 && (
        <label>
          Removed affix
          <select
            value={sel.remove ?? ""}
            onChange={(e) =>
              reset({
                ...sel,
                ids: [],
                remove:
                  e.target.value === "" ? undefined : Number(e.target.value),
              })
            }
          >
            <option value="">Select a possible loss</option>
            {p.before.map((t, i) => (
              <option key={t.id} value={i}>
                {t.label ?? t.name} · {input.original[i]}
              </option>
            ))}
          </select>
        </label>
      )}
      {p.selectRange && (
        <div className="roll-picks">
          {(["low", "high"] as const).map((edge) => (
            <button
              type="button"
              key={edge}
              aria-pressed={edge === sel.edge}
              onClick={() => reset({ edge })}
            >
              All {edge} rolls
            </button>
          ))}
        </div>
      )}
      {p.choices.length > 0 && (
        <>
          <input
            type="search"
            aria-label="Find outcome"
            placeholder="Find a stat, affix or tag"
            value={filter}
            onChange={(e) => search(e.target.value)}
          />
          <select
            aria-label="Possible addition"
            value=""
            onChange={(e) => {
              if (e.target.value)
                reset({ ...sel, ids: [...ids, e.target.value] });
            }}
          >
            <option value="">
              {choices.length} possible tiers · choose one
            </option>
            {choices.map((t) => (
              <option key={t.id} value={t.id}>
                {t.side} · {t.label ?? t.name} · {t.lines.join(" / ")}
              </option>
            ))}
          </select>
        </>
      )}
      <div className="outcome-cost">
        <span>
          {p.used} × {p.currency}
        </span>
        <b>
          {price == null
            ? "Price unknown"
            : display.format(price) +
              " each" +
              (names.some((n) => snap.staleCosts.includes(n)) || snap.stale
                ? " · stale"
                : "")}
        </b>
      </div>
      {p.reason && <div>{p.reason}</div>}
      {input &&
        (p.used > 0 ||
          ids.length > 0 ||
          (p.choices.length > 0 && sel.remove !== undefined)) && (
          <div className="outcome-result">
            <strong>
              {p.used ? "Possible result" : "Incomplete selection"} ·{" "}
              {input.rarity} → {p.rarity}
            </strong>
            {sel.remove !== undefined && (
              <del>{input.original[sel.remove]}</del>
            )}
            {p.after.map((t, i) => {
              const index = p.originalIndices[i] ?? -1;
              const value = p.values[i];
              return (
                <div key={t.id}>
                  {index < 0 ? (
                    <ins>
                      + {t.label ?? t.name} · {t.lines.join(" / ")}
                    </ins>
                  ) : value !== undefined ? (
                    <span>
                      {input.original[index]} → <ins>{value}</ins>
                    </span>
                  ) : (
                    input.original[index]
                  )}
                </div>
              );
            })}
            <small>
              Other properties preserved.{" "}
              {p.selectRange
                ? "Example values only."
                : "New stats show tier ranges."}{" "}
              Odds unknown.
            </small>
          </div>
        )}
      <div className="roll-picks">
        {ids.length > 0 && (
          <button
            type="button"
            onClick={() => reset({ ...sel, ids: ids.slice(0, -1) })}
          >
            Change addition
          </button>
        )}
        <button type="button" onClick={() => reset({})}>
          Reset preview
        </button>
      </div>
      <small>
        Partial coverage · excludes unverified effects, tag changes and tier
        exceptions.
      </small>
    </details>
  );
}
