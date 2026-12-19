import { PriceDisplay } from "./priceDisplay";
import { price } from "./techniques";
import { useEffect, useState } from "react";
import type { BenchState } from "./sessions";
import {
  library,
  matchRecipes,
  requirements,
  encodeRecipe,
  decodeRecipe,
  type Entry,
  type Match,
} from "./recipes";

const modes = ["All", "Matches", "Reviewed", "Inactive"] as const;
function Focus({
  recipe: r,
  match,
  block,
}: {
  recipe: Entry;
  match?: Match | undefined;
  block: string;
}) {
  const [limit, show] = useState(5);
  const live = match && r.steps[match.step];
  return (
    <article className="recipe-focus" key={r.id}>
      <small>
        {r.id} · Patch {r.patch} · v{r.revision}
      </small>
      <h2>{r.title}</h2>
      <p>{r.goal}</p>
      {r.reason ? (
        <div className="recipe-warning">
          <b>
            Inactive ·{" "}
            {r.id.startsWith("INV-") ? "Legacy" : "Needs verification"}
          </b>
          <p>{r.reason}</p>
        </div>
      ) : (
        <>
          <small>Requires {requirements(r)}</small>
          {live && match ? (
            <div className="recipe-next">
              <h3>
                Next step
                {r.steps.length > 1 && r.id !== "S-QUALITY"
                  ? " · " + (match.step + 1) + " of " + r.steps.length
                  : ""}
              </h3>
              <p>{live.instruction}</p>
              {match.options.length > 1 && (
                <small>
                  Choose one alternative. Each price covers the listed inputs
                  for this step.
                </small>
              )}
              {match.options.slice(0, limit).map((o) => (
                <div className="recipe-option" key={o.name}>
                  <div>
                    <strong>{o.name}</strong>
                    <b>{price(o)}</b>
                  </div>
                  {o.inputs.length > 1 && (
                    <small>
                      {o.inputs
                        .map(
                          (i) =>
                            i.name +
                            " " +
                            (i.price === null
                              ? "?"
                              : new PriceDisplay(o.display).format(i.price)),
                        )
                        .join(" + ")}
                    </small>
                  )}
                  <span>{o.effect}</span>
                  <small>{o.detail}</small>
                </div>
              ))}
              {match.options.length > limit && (
                <button onClick={() => show(match.options.length)}>
                  Show {match.options.length - limit} more
                </button>
              )}
              <small>
                Check active omens before spending. Rescan with Alt+2 after one
                action.
              </small>
            </div>
          ) : (
            <p className="recipe-warning">
              {block ||
                "The scan does not meet the requirements or no verified input combination is available."}
            </p>
          )}
          <h3>Stop or reassess</h3>
          <p>{r.stop}</p>
          <details open={!match}>
            <summary>Recipe steps · reference</summary>
            <ol>
              {r.steps.map((s, i) => (
                <li
                  key={i}
                  aria-current={match?.step === i ? "step" : undefined}
                >
                  <b>
                    {s.rarity}
                    {s.count
                      ? " · " + s.count + " affix" + (s.count > 1 ? "es" : "")
                      : ""}
                  </b>{" "}
                  {s.instruction}
                  <small>
                    {s.choices.length > 6
                      ? "Choose a compatible tier after scanning."
                      : s.choices.map((row) => row.join(" + ")).join(" or ")}
                  </small>
                </li>
              ))}
            </ol>
          </details>
          <details>
            <summary>Export reviewed JSON</summary>
            <textarea
              aria-label="Recipe JSON"
              readOnly
              rows={6}
              onFocus={(e) => e.target.select()}
              value={encodeRecipe(r)}
            />
          </details>
        </>
      )}
      <a href={r.source} target="_blank" rel="noreferrer">
        View source ↗
      </a>
    </article>
  );
}
export function RecipesPage() {
  const [data, update] = useState<BenchState>();
  const [query, search] = useState("");
  const [mode, filter] = useState<(typeof modes)[number]>("All");
  const [picked, pick] = useState("");
  const [raw, setRaw] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    let live = true;
    const off = window.savant.onBench(update);
    void window.savant.bench().then(
      (s) => {
        if (live) update((old) => old ?? s);
      },
      () => {
        if (live) setMessage("Inspection unavailable.");
      },
    );
    return () => {
      live = false;
      off();
    };
  }, []);
  const item = data?.latest?.item;
  const matches = matchRecipes(data?.rollView, data?.advice);
  const map = new Map(matches.map((m) => [m.id, m]));
  const block = !item
    ? "Scan equipment or paste an item in Crafting."
    : data?.rollView?.preview
      ? "Confirm the league and patch, then rescan."
      : !data?.advice?.rows.length
        ? (data?.advice?.limits[0] ?? "Waiting for a verified modifier pool.")
        : "";
  function rank(r: Entry) {
    return map.has(r.id) ? 0 : r.reason ? 2 : 1;
  }
  const rows = library
    .filter(
      (r) =>
        (mode === "All" ||
          (mode === "Matches" && map.has(r.id)) ||
          (mode === "Reviewed" && !r.reason) ||
          (mode === "Inactive" && !!r.reason)) &&
        [
          r.id,
          r.title,
          r.goal,
          r.reason,
          requirements(r),
          ...r.steps.flatMap((s) => [s.instruction, ...s.choices.flat()]),
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => rank(a) - rank(b));
  const selected = rows.find((r) => r.id === picked) || rows[0];
  const input = data?.rollView?.input;
  function mismatch(r: Entry) {
    if (block || !input) return block;
    if (r.category && r.category !== input.category)
      return (
        "Requires " + r.category + ". The last scan was " + input.category + "."
      );
    if (r.base && r.base !== input.base) return "Requires " + r.base + ".";
    if (r.minimum && input.level < r.minimum)
      return (
        "Item level " +
        input.level +
        " is below this recipe’s target of " +
        r.minimum +
        "."
      );
    if (!r.steps.some((s) => s.rarity === input.rarity))
      return "No " + input.rarity + " step in this recipe. Stop and reassess.";
    if (r.speed) {
      const speed =
        input.rolled[
          input.installed.findIndex((t) => t.group === "MovementVelocity")
        ]?.[0] ?? 0;
      if (speed < r.speed)
        return (
          "Requires " +
          r.speed +
          "% movement speed. This scan has " +
          speed +
          "%."
        );
    }
    if (r.id === "S-SIDE-WHITTLING")
      return (
        data?.advice?.limits
          .filter((l) => l.includes("Whittling tie"))
          .join(" ") ||
        "No additional isolated target. Compare Whittling alone or a single Erasure omen."
      );
    if (r.guard === "lowest")
      return "A unique eligible lowest-level modifier could not be verified.";
    if (r.guard === "isolated")
      return "A safe, isolated removal could not be verified.";
    const names = r.steps.flatMap((s) => s.choices.flat());
    return (
      data?.advice?.limits.find((l) =>
        names.some((n) => l.startsWith(n + " ·")),
      ) ?? ""
    );
  }
  return (
    <div className="mechanics recipes">
      <div className="mechanic-heading">
        <h1>Recipes</h1>
        <small>
          Patch {library[0]?.patch} · {library.length} recipes ·{" "}
          {library.filter((r) => !r.reason).length} reviewed
        </small>
      </div>
      <div className="mechanic-scan recipe-scan">
        {item && (
          <strong data-rarity={item.rarity}>
            Last equipment scan · {item.name} · iLvl {item.level} ·{" "}
          </strong>
        )}
        {block ||
          matches.length +
            (matches.length === 1 ? " match" : " matches") +
            " · Prices are per attempt."}
      </div>
      <div className="mechanic-tools">
        <input
          aria-label="Search recipes"
          type="search"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            pick("");
          }}
          placeholder="Search goals, items or currencies"
        />
        {modes.map((m) => (
          <button
            key={m}
            aria-pressed={mode === m}
            onClick={() => {
              filter(m);
              pick("");
            }}
          >
            {m}
          </button>
        ))}
      </div>
      <details className="recipe-import">
        <summary>Open reviewed JSON</summary>
        <small>
          Paste an exported definition to open its matching version. Custom and
          modified steps stay inactive.
        </small>
        <textarea
          aria-label="Paste recipe JSON"
          maxLength={64000}
          rows={3}
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value);
            setMessage("");
          }}
        />
        <button
          onClick={() => {
            try {
              const r = decodeRecipe(raw);
              pick(r.id);
              filter("All");
              search("");
              setMessage("Opened " + r.title);
            } catch (e) {
              setMessage(
                e instanceof Error ? e.message : "Cannot open this recipe.",
              );
            }
          }}
        >
          Check and open
        </button>{" "}
        <small role="status">{message}</small>
      </details>
      <div className="recipe-layout">
        <div
          className="recipe-results"
          key={mode + query + (item?.itemText ?? "")}
        >
          {rows.map((r) => (
            <button
              key={r.id}
              aria-pressed={selected === r}
              onClick={() => pick(r.id)}
            >
              <span>{r.title}</span>
              <small>
                {map.has(r.id) ? "Match" : r.reason ? "Inactive" : "Reviewed"}
              </small>
            </button>
          ))}
          {!rows.length && <p>No recipes match these filters.</p>}
        </div>
        {selected && (
          <Focus
            key={selected.id + item?.itemText}
            recipe={selected}
            match={map.get(selected.id)}
            block={mismatch(selected)}
          />
        )}
      </div>
    </div>
  );
}
