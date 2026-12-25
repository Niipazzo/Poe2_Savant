import type { ScreenProps } from "./main";
import { useEffect, useId, useMemo, useRef, useState } from "react";
export function CurrencyCombo({
  units,
  query,
  label = "Used currency",
  chooseId,
  favourites,
  type,
}: {
  units: ScreenProps["state"]["units"];
  query: string;
  label?: string;
  chooseId?: (id: string) => void;
  favourites?: readonly string[];
  type: (q: string) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);

  const [open, expand] = useState(false);
  const [index, highlight] = useState(0);
  const ordered = useMemo(
    () =>
      [...units].sort((a, b) =>
        a.label.localeCompare(b.label, "en", { sensitivity: "base" }),
      ),
    [units],
  );
  const words = query.trim().toLowerCase().split(/\s+/);
  const matches = ordered.filter((u) =>
    words.every((word) => u.label.toLowerCase().includes(word)),
  );
  const choice = matches.find(
    (u) => u.label.toLowerCase() === query.trim().toLowerCase(),
  );
  const current = matches[index];
  useEffect(() => {
    input.current?.setCustomValidity(
      choice ? "" : "Choose a currency from the list.",
    );
  }, [choice, query]);
  useEffect(() => {
    if (open)
      document
        .getElementById(id + "-" + index)
        ?.scrollIntoView({ block: "nearest" });
  }, [open, index, id]);
  const choose = (unit: typeof current) => {
    if (!unit) return;
    if (chooseId) chooseId(unit.id);
    else type(unit.label);
    highlight(0);
    expand(false);
  };
  return (
    <div className="currency-combo">
      <label htmlFor={id}>{label}</label>
      <input type="hidden" name="currency" value={choice?.id ?? ""} />
      <input
        ref={input}
        autoFocus={!!chooseId}
        id={id}
        role="combobox"
        required
        autoComplete="off"
        placeholder="Search currencies"
        aria-expanded={open}
        aria-controls={id + "-list"}
        aria-autocomplete="list"
        aria-activedescendant={open && current ? id + "-" + index : undefined}
        value={query}
        onChange={(e) => {
          type(e.target.value);
          highlight(0);
          expand(true);
        }}
        onFocus={(e) => {
          e.target.select();
          expand(true);
        }}
        onClick={() => expand(true)}
        onBlur={() => expand(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            e.stopPropagation();
            expand(false);
          }
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            expand(true);
            highlight(
              Math.max(
                0,
                Math.min(
                  matches.length - 1,
                  index + (open ? (e.key === "ArrowDown" ? 1 : -1) : 0),
                ),
              ),
            );
          }
          if (e.key === "Enter" && open) {
            e.preventDefault();
            choose(current);
          }
        }}
      />
      {open && (
        <div
          id={id + "-list"}
          role="listbox"
          aria-label="Currencies"
          onMouseDown={(e) => e.preventDefault()}
        >
          {matches.map((unit, i) => (
            <div
              key={unit.id}
              id={id + "-" + i}
              role="option"
              aria-selected={i === index}
              onClick={() => choose(unit)}
            >
              {unit.label}
              {favourites?.includes(unit.id) ? " · Remove from favourites" : ""}
            </div>
          ))}
          {!matches.length && <small>No matching currency</small>}
        </div>
      )}
    </div>
  );
}
