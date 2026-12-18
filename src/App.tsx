import { modifierLabel } from "./modifierLabel";
import { Captures } from "./Captures";
import { PriceDisplay } from "./priceDisplay";
import { RecipesPage } from "./RecipesPage";
import { quickCheck } from "./nextCraft";
import { NextCraft } from "./NextStep";
import { Glance } from "./Advice";
import { MechanicsPage } from "./MechanicsPage";
import { KnowledgePage } from "./KnowledgePage";
import { PoolDetails } from "./PoolDetails";
import { confidence, type Assessment, type Decision } from "./evaluation";
import { MarketPanel, type MarketPage } from "./MarketPanel";
import type { Guidance } from "./strategies";
import type { Notice } from "./discovery";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

import type { Inspection } from "./parser";
import type { Bridge } from "./preload";
import type { Preferences } from "./preferences";
import "./app.css";
import emblem from "../assets/tray.png";

declare global {
  interface Window {
    savant: Bridge;
  }
}
const api = window.savant;
function glyph(path: string) {
  return function Icon({ size = 24 }: { size?: number }) {
    return (
      <svg
        aria-hidden="true"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={path} />
      </svg>
    );
  };
}
const Hammer = glyph("M3 20l10-10 2 2L5 22zM8 5l4-3 10 10-4 4-4-5z");
const Coins = glyph(
  "M3 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0M3 6v5c0 4 16 4 16 0V6M3 11v5c0 4 16 4 16 0v-5",
);
const shortcutLabel = (letter: string) =>
  letter === "Ctrl+C" ? letter : "Alt+" + letter;
const Settings2 = glyph(
  "M3 7h3m5 0h10M6 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M3 17h10m5 0h3m-8 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0",
);
const X = glyph("M6 6l12 12M6 18L18 6");
const Scan = glyph(
  "M3 7V5q0-2 2-2h2m10 0h2q2 0 2 2v2m0 10v2q0 2-2 2h-2M7 21H5q-2 0-2-2v-2",
);
const Eye = glyph(
  "M2 12Q12 -3 22 12Q12 27 2 12ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
);
const Check = glyph("M4 13l5 5L20 6");
const ArrowUpLeft = glyph("M6 15V6h9M6 6l12 12");
const ArrowUpRight = glyph("M9 6h9v9M18 6L6 18");
const ArrowDownLeft = glyph("M6 9v9h9M6 18L18 6");
const ArrowDownRight = glyph("M9 18h9V9M18 18L6 6");
const corners = [
  ["Top left", ArrowUpLeft],
  ["Top right", ArrowUpRight],
  ["Bottom left", ArrowDownLeft],
  ["Bottom right", ArrowDownRight],
] as const;

function Brand() {
  return (
    <div className="brand">
      <img src={emblem} alt="" />
      PoE2 <b>Savant</b>
    </div>
  );
}

function Shortcut() {
  const [state, set] = useState<{
    letter: string;
    conflict: boolean;
    toggleAvailable: boolean;
  }>();
  const [busy, working] = useState(false);
  useEffect(() => {
    void api.shortcut().then(set);
  }, []);
  async function change(letter: string) {
    working(true);
    try {
      set(await api.shortcut(letter));
    } finally {
      working(false);
    }
  }
  return (
    <fieldset disabled={busy || !state} className="shortcut">
      <legend>Inspect hovered item</legend>
      <p>
        Alt shortcuts copy the hovered item. Ctrl+C reads your own fresh PoE2
        item copy locally.
      </p>
      <div>
        {["", "E", "Q", "2", "Ctrl+C"].map((letter) => (
          <button
            key={letter}
            aria-pressed={state?.letter === letter}
            onClick={() => void change(letter)}
          >
            {letter ? shortcutLabel(letter) : "Off"}
          </button>
        ))}
      </div>
      {state && (
        <p data-copy-error={state.toggleAvailable ? undefined : ""}>
          {state.toggleAvailable
            ? "Alt+1 · Show or hide the overlay without scanning."
            : "Alt+1 unavailable. Close other copies of Savant and restart."}
        </p>
      )}
      {state?.conflict && (
        <small role="alert">
          Shortcut unavailable. Choose another or turn it off.
        </small>
      )}
    </fieldset>
  );
}
function Settings({
  prefs,
  update,
}: {
  prefs: Preferences;
  update: (value: Preferences) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [page, setPage] = useState<
    "Overlay" | "Knowledge" | "Mechanics" | "Recipes" | "Market" | MarketPage
  >(
    location.hash === "#currencies"
      ? "Currencies"
      : location.hash === "#workbench"
        ? "Crafting"
        : "Overlay",
  );
  const [opened, markOpened] = useState(page !== "Overlay");
  function navigate(next: typeof page) {
    if (
      next !== "Overlay" &&
      next !== "Knowledge" &&
      next !== "Mechanics" &&
      next !== "Market" &&
      next !== "Recipes"
    )
      markOpened(true);
    setPage(next);
    if (next === "Currencies")
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLInputElement>(".currency-list input")
          ?.select(),
      );
  }
  useEffect(
    () =>
      api.onOpenBench((currency) =>
        navigate(currency ? "Currencies" : "Crafting"),
      ),
    [],
  );
  const overlay = page === "Overlay";
  const navigation = (
    <div className="settings-nav">
      <Brand />
      <nav className="segments" aria-label="Workbench pages">
        {(
          [
            "Overlay",
            "Crafting",
            "Recipes",
            "Currencies",
            "Market",
            "Mechanics",
            "Risk profiles",
          ] as const
        ).map((name) => (
          <button
            key={name}
            aria-pressed={page === name}
            onClick={() => navigate(name)}
          >
            {name}
          </button>
        ))}
        {api.knowledge && (
          <button
            aria-pressed={page === "Knowledge"}
            onClick={() => navigate("Knowledge")}
          >
            Knowledge
          </button>
        )}
      </nav>
    </div>
  );
  async function save(value: Preferences) {
    setBusy(true);
    try {
      const ok = await api.save(value);
      setError(!ok);
      if (ok) update(value);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className={overlay ? "settings" : "settings market"}>
      {navigation}
      {page === "Market" && <Captures />}
      {page === "Mechanics" && <MechanicsPage />}
      {page === "Recipes" && <RecipesPage />}
      {page === "Knowledge" && <KnowledgePage />}
      {opened && (
        <div
          className="page-body"
          hidden={
            overlay ||
            page === "Knowledge" ||
            page === "Market" ||
            page === "Mechanics" ||
            page === "Recipes"
          }
        >
          <MarketPanel
            small={prefs.small ?? "Ex"}
            page={
              page === "Overlay" ||
              page === "Knowledge" ||
              page === "Market" ||
              page === "Mechanics" ||
              page === "Recipes"
                ? "Crafting"
                : page
            }
          />
        </div>
      )}
      {overlay && (
        <>
          <h1>Overlay settings</h1>
          <fieldset disabled={busy}>
            <legend>Text size</legend>
            <div className="sizes">
              {(["Small", "Medium", "Large"] as const).map((size) => (
                <button
                  key={size}
                  aria-pressed={size === prefs.size}
                  onClick={() => void save({ ...prefs, size })}
                >
                  {size}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset disabled={busy}>
            <legend>Screen corner</legend>
            <div className="corners">
              {corners.map(([corner, Icon]) => (
                <button
                  key={corner}
                  aria-pressed={corner === prefs.corner}
                  onClick={() => void save({ ...prefs, corner })}
                >
                  <Icon size={16} />
                  {corner}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset disabled={busy}>
            <legend>Price display</legend>
            <div className="sizes" style={{ gridTemplateColumns: "1fr 1fr" }}>
              {(["Ex", "Chaos"] as const).map((small) => (
                <button
                  key={small}
                  aria-pressed={(prefs.small ?? "Ex") === small}
                  onClick={() => void save({ ...prefs, small })}
                >
                  {small} / Div
                </button>
              ))}
            </div>
            <small>
              Switch to Div at 1 Divine Orb. Missing rates fall back to the
              original unit.
            </small>
          </fieldset>
          <Shortcut />
          <footer>
            <span role="status" data-copy-error={error ? "" : undefined}>
              {error ? (
                "Could not save changes"
              ) : busy ? (
                "Saving…"
              ) : (
                <>
                  <Check size={15} /> Saved locally
                </>
              )}
            </span>
            <button className="preview" onClick={() => api.show()}>
              <Eye size={16} />
              Show overlay
            </button>
          </footer>
        </>
      )}
    </main>
  );
}

const messages = {
  Reading: "Release Alt to inspect…",
  Failed: "Item text could not be decoded.",
  Held: "Alt stayed down. Tap and release the shortcut.",
  Focus: "PoE2 lost focus before the copy finished.",
  Blocked: "Copy shortcut blocked. Release other keys and try again.",
  Unchanged: "PoE2 didn’t update the clipboard. Try Ctrl+C on this item.",
  Busy: "Clipboard busy. Try again.",
  Replaced: "Clipboard changed again during the copy.",
  Owner:
    "Another or unidentified window owns the copy. Pause clipboard tools and retry.",
  Unverified:
    "No clipboard owner. The copy wasn’t recognised as English equipment.",
  NoText: "Clipboard updated without item text.",
  NoSequence: "Windows clipboard tracking unavailable.",
  Invalid: "Couldn’t read this item.",
  Language: "Only English item text is supported.",
  Unsupported: "This item class or rarity isn’t supported.",
};
function readable(group: string) {
  return modifierLabel(group);
}
function Discovery({ notice }: { notice: Notice }) {
  const [asking, ask] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const fresh = notice.stats.filter((s) => s.added && s.count === 1).length;
  async function confirm() {
    setBusy(true);
    try {
      if (!(await api.distinct(notice.id))) setFailed(true);
    } catch {
      setFailed(true);
    }
  }
  return (
    <aside className="discovery" role="status">
      <div>Unknown modifiers may change crafting options.</div>
      {notice.state === "saving" ? (
        <small>Saving locally…</small>
      ) : notice.state === "failed" ? (
        <small data-copy-error="">
          Couldn’t save locally. Inspect again to retry.
        </small>
      ) : notice.state === "confirmed" ? (
        <small>Separate item recorded.</small>
      ) : fresh > 0 ? (
        <small>
          {fresh} new modifier {fresh === 1 ? "line" : "lines"} recorded
          locally.
        </small>
      ) : null}
      {notice.canConfirm &&
        (failed ? (
          <small data-copy-error="">Inspect again to confirm.</small>
        ) : asking ? (
          <>
            <div>Count this as another identical item?</div>
            <div className="actions">
              <button disabled={busy} onClick={() => void confirm()}>
                Yes, count separately
              </button>
              <button disabled={busy} onClick={() => ask(false)}>
                Cancel
              </button>
            </div>
          </>
        ) : (
          <button onClick={() => ask(true)}>Different item?</button>
        ))}
    </aside>
  );
}
function Crafting({ data, decision }: { data: Guidance; decision: Decision }) {
  const { strategy, reference, next, actions, reason, outcome } = data;
  const titles = {
    success: "Stop · Target met",
    partial: "Stop · Partial result",
    failure: "Stop · Target missed",
    unknown: "Check item before crafting",
    progress: "Review this step",
  };
  return (
    <div className="pool">
      {data.context?.preview && (
        <small>Preview only · confirm patch and league before crafting.</small>
      )}
      {strategy && <small>Boots · {strategy.name}</small>}
      {decision.verdict !== "Craft" && (
        <>
          <div>
            <strong>
              {next
                ? "Possible step · " +
                  next.name.replace("Orb of ", "").replace(" Orb", "")
                : (data.title ?? titles[outcome])}
            </strong>
          </div>
          <div>{reason}</div>
          {next && (
            <div>
              No orb tier selected. Compare selling now with likely outcomes and
              current currency costs. Rescan after each step.
            </div>
          )}
        </>
      )}
      {decision.verdict === "Manual Review" && (
        <small>Craft profitability unknown.</small>
      )}
      <details>
        <summary>Actions and evidence</summary>
        {strategy && <p>Goal · {strategy.target}</p>}
        {data.issue ? (
          <div>{data.title && data.issue + " "}Currency options withheld.</div>
        ) : (
          actions.map((action) => (
            <div key={action.id}>
              {action.name} ·{" "}
              {action.reason ??
                (data.context?.preview ? "Preview only" : "Eligible")}
            </div>
          ))
        )}
        <p>
          Reference patch {reference.patch} ·{" "}
          {data.context?.patch
            ? "Active patch " + data.context.patch
            : "game version unconfirmed"}
        </p>
        <small>
          {strategy && <>Savant route v{strategy.revision} · </>}
          <a href={reference.currency} target="_blank" rel="noreferrer">
            Currency rules
          </a>{" "}
          ·{" "}
          <a href={reference.modifiers} target="_blank" rel="noreferrer">
            Boot modifiers
          </a>{" "}
          ·{" "}
          <a href={reference.data} target="_blank" rel="noreferrer">
            {reference.catalogue}
          </a>
        </small>
      </details>
    </div>
  );
}
const marks = {
  Sell: glyph("M3 3h9l9 9-9 9-9-9zM8 8h.1"),
  Vendor: glyph("M3 5h18l-2 15H5zM8 10h8"),
  Craft: glyph("M3 18 14 7l3 3L6 21zM9 5l4-3 9 9-3 3z"),
  "Manual Review": glyph("M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6"),
};
function Recommendation({
  value,
  hint,
}: {
  value: Assessment;
  hint?: string | undefined;
}) {
  const { decision, estimate } = value;
  const Mark = marks[decision.verdict];
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const minutes = estimate
    ? Math.max(0, Math.floor((now - estimate.at) / 60000))
    : 0;
  const age =
    minutes >= 1440
      ? Math.floor(minutes / 1440) + "d"
      : minutes >= 60
        ? Math.floor(minutes / 60) + "h"
        : minutes + "m";
  return (
    <div className="verdict" data-verdict={decision.verdict}>
      <strong>
        <Mark size={20} />
        {decision.verdict}
      </strong>
      {decision.verdict !== "Manual Review" && (
        <div className="next">
          {confidence(value, now) === "Low"
            ? "Recheck prices before acting"
            : decision.verdict === "Craft"
              ? "Use " + decision.action + " and rescan"
              : decision.verdict === "Sell"
                ? "List at your sell-now estimate"
                : "Sell to an NPC"}
        </div>
      )}
      <div>{hint ?? decision.reason}</div>
      {value.next?.comparison?.current?.wide ? (
        <small>Manual Review · similar asks vary by more than 2×</small>
      ) : (
        value.next?.comparison?.current && (
          <small>
            Similar asks ·{" "}
            {new PriceDisplay(value.display).format(
              value.next.comparison.current.low,
            )}{" "}
            –{" "}
            {new PriceDisplay(value.display).format(
              value.next.comparison.current.high,
            )}{" "}
            · {value.next.comparison.current.count} listings · oldest{" "}
            {Math.floor(
              (Date.now() - value.next.comparison.current.oldest) / 3600000,
            )}
            h ago
          </small>
        )
      )}
      <div className="evidence">
        <span
          title={estimate ? new Date(estimate.at).toLocaleString() : undefined}
        >
          {estimate
            ? "Your estimate · " +
              new PriceDisplay(value.display).format(
                estimate.price,
                estimate.currency === "Chaos"
                  ? "Chaos"
                  : estimate.currency === "Div"
                    ? "Div"
                    : "Ex",
              ) +
              " · " +
              (estimate.at > now + 60000
                ? "Check date"
                : minutes === 0
                  ? "Just now"
                  : age + " ago")
            : "No valuation"}
        </span>
        <span>Confidence · {confidence(value, now)}</span>
      </div>
    </div>
  );
}
function Details({
  result,
  assessment,
  expanded,
}: {
  result: Inspection;
  assessment: Assessment | null;
  expanded: boolean;
}) {
  const decision = assessment?.decision;
  if (result.status === "Price")
    return (
      <section>
        <div>
          <h1>{result.name}</h1>
          <p role="status">
            <strong>{result.price}</strong> each{result.stale ? " · Stale" : ""}
          </p>
        </div>
      </section>
    );
  if (result.status === "Trade")
    return (
      <section>
        <p role="status">No matching saved price for {result.name}.</p>
      </section>
    );
  if (result.status !== "Item")
    return (
      <section>
        <p
          role="status"
          data-copy-error={result.status === "Reading" ? undefined : ""}
        >
          {messages[result.status]}
        </p>
      </section>
    );
  return (
    <article className="item" key={result.itemText}>
      <h1 data-rarity={result.rarity}>{result.name}</h1>
      <p>
        {result.rarity} ·{" "}
        {result.base && result.base !== result.name
          ? result.base
          : result.category}{" "}
        · Level {result.level}
      </p>
      {assessment ? (
        <Recommendation
          key={assessment.reportId}
          value={assessment}
          hint={
            expanded ? undefined : quickCheck(result, result.pool, assessment)
          }
        />
      ) : (
        <p role="status">Preliminary · Checking local evidence…</p>
      )}
      {expanded &&
        assessment?.advice &&
        (result.pool?.input?.patch === "1.0" ||
          decision?.verdict === "Manual Review") && (
          <>
            {result.pool && assessment.next ? (
              <NextCraft
                key={assessment.next.scanId}
                view={result.pool}
                advice={assessment.advice}
                context={assessment.next}
              />
            ) : (
              <Glance advice={assessment.advice} />
            )}
            {!!assessment.recipeCount && (
              <small>
                {assessment.recipeCount} recipe matches · Alt+4 → Recipes
              </small>
            )}
          </>
        )}
      {result.notice && (
        <Discovery key={result.notice.id} notice={result.notice} />
      )}
      {expanded && (
        <div className="inspection-grid">
          <div>
            {decision && result.guidance && (
              <Crafting data={result.guidance} decision={decision} />
            )}
            {!result.base && <p>Base unresolved</p>}
            {result.summary && (
              <div className="capacity">
                <strong>
                  {result.summary.defence ?? "Base outside catalogue"}
                </strong>
                {result.summary.open ? (
                  <div>
                    Open slots · {result.summary.open.Prefix} prefix ·{" "}
                    {result.summary.open.Suffix} suffix
                  </div>
                ) : (
                  <div>Open slots unknown</div>
                )}
                {result.summary.locked && <div>Modification restricted</div>}
              </div>
            )}
            {[
              ...result.properties,
              ...result.requirements,
              ...result.restrictions,
            ].map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
          <div className="affixes">
            {result.mods.map((mod, i) => {
              if (result.mods[i - 1]?.instance === mod.instance) return null;
              const detail = result.summary?.lines[i];
              return (
                <div className="mod" key={i}>
                  <small>
                    {mod.evidence?.startsWith("{ Desecrated ") && "Desecrated "}
                    {mod.type ?? detail?.side ?? "Unclassified"}
                    {mod.tier
                      ? " · T" + mod.tier
                      : detail?.group
                        ? " · Tier unknown"
                        : ""}
                  </small>
                  {result.mods
                    .filter((line) => line.instance === mod.instance)
                    .map((line, j) => (
                      <div key={j}>
                        {line.text}
                        {result.notice?.stats
                          .filter((s) => s.line === result.mods.indexOf(line))
                          .map((s) => (
                            <small className="observed" key={s.line}>
                              Observed · {s.count}{" "}
                              {s.count === 1 ? "item" : "items"}
                              {s.ranges.length > 0
                                ? " · " +
                                  s.ranges
                                    .map(([lo, hi]) =>
                                      lo === hi ? String(lo) : lo + "–" + hi,
                                    )
                                    .join(" / ")
                                : ""}
                            </small>
                          ))}
                      </div>
                    ))}
                  {detail?.group ? (
                    <small>
                      {readable(detail.group)} · {detail.tags?.join(", ")}
                      <br />
                      Reference · level {detail.level}+ ·{" "}
                      {detail.ranges?.join(" / ")}
                      {detail.conflict && (
                        <b className="disputed">Item differs from reference</b>
                      )}
                    </small>
                  ) : (
                    <small>
                      {result.checks?.some(
                        (c) =>
                          c.instance === mod.instance && c.state === "Verified",
                      )
                        ? "PoB reference matched"
                        : "Group and range unknown"}
                    </small>
                  )}
                </div>
              );
            })}
            {result.checks?.some((c) => c.state === "Conflict") && (
              <b className="disputed">
                Modifier conflict · Review before crafting
              </b>
            )}
            {result.checks
              ?.filter(
                (c) =>
                  c.state === "Conflict" ||
                  c.reason === "No matching definition",
              )
              .map((c, i) => (
                <small key={i}>
                  {c.name} · {c.reason}
                </small>
              ))}
            {result.pool && (
              <PoolDetails pool={result.pool} key={result.itemText} />
            )}
          </div>
        </div>
      )}
    </article>
  );
}
function CopyReport({ id }: { id: number }) {
  const [label, setLabel] = useState("Copy report");
  return (
    <button
      className="copy-report"
      onClick={() => {
        void api
          .copyReport(id)
          .catch(() => false)
          .then((ok) => setLabel(ok ? "Copied" : "Retry copy"));
      }}
    >
      {label}
    </button>
  );
}
function Overlay({ prefs }: { prefs: Preferences }) {
  const [assessment, setEstimate] = useState<Assessment | null>(null);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => api.onExpanded(setExpanded), []);
  useEffect(() => api.onEstimate(setEstimate), []);
  const [result, setResult] = useState<Inspection>();
  const [letter, setLetter] = useState("");
  useEffect(() => {
    const off = api.inspect(setResult);
    const unsubscribe = api.onShortcut((value) => {
      setLetter(value);
      setResult(undefined);
    });
    void api.shortcut().then((state) => setLetter(state.letter));
    return () => {
      off();
      unsubscribe();
    };
  }, []);
  return (
    <main data-expanded={expanded} className={"overlay " + prefs.size}>
      <header>
        <Brand />
        <button
          aria-label="Currencies"
          title="Currencies (Alt+3)"
          onClick={() => api.openBench(true)}
        >
          <Coins />
        </button>
        <button
          aria-label="Workbench"
          title="Workbench (Alt+4)"
          onClick={() => api.openBench()}
        >
          <Hammer />
        </button>
        {result?.status === "Item" && assessment?.reportId !== undefined && (
          <CopyReport key={assessment.reportId} id={assessment.reportId} />
        )}
        <button
          aria-label="Settings"
          title="Settings"
          onClick={() => api.settings()}
        >
          <Settings2 />
        </button>
        <button
          aria-label="Hide overlay"
          title="Hide overlay"
          onClick={() => api.hide()}
        >
          <X />
        </button>
      </header>
      {result ? (
        <Details result={result} assessment={assessment} expanded={expanded} />
      ) : (
        <section>
          <div className="seal">
            <Scan />
            <i />
          </div>
          <div>
            <h1>Ready to inspect</h1>
            <p>
              {letter
                ? "Hover equipment and press " + shortcutLabel(letter)
                : "Enable a shortcut in Settings"}
            </p>
          </div>
        </section>
      )}
      {assessment?.budget && result?.status === "Item" && (
        <div className="budget-strip">
          Spent {assessment.budget.estimated ? "≈ " : ""}
          {new PriceDisplay(assessment.display).format(
            assessment.budget.spent,
          )}{" "}
          · Remaining{" "}
          {assessment.budget.remaining === null
            ? "unknown"
            : new PriceDisplay(assessment.display).format(
                assessment.budget.remaining,
              )}
        </div>
      )}
      <footer>
        <span>
          <i />{" "}
          {result?.status === "Item"
            ? assessment
              ? assessment.decision.verdict === "Manual Review"
                ? "Review details before spending"
                : "Local assessment"
              : "Analysis pending"
            : "Local inspection"}
        </span>
        {result?.status === "Item" ? (
          <button aria-expanded={expanded} onClick={() => api.toggleDetails()}>
            {expanded ? "Collapse" : "Details"}
            <span aria-hidden="true">{expanded ? "−" : "+"}</span>
          </button>
        ) : (
          <button onClick={() => api.settings()}>Settings</button>
        )}
      </footer>
    </main>
  );
}

function App() {
  const [prefs, setPrefs] = useState<Preferences>();
  const [error, setError] = useState(false);
  useEffect(() => {
    let current = true;
    const unsubscribe = api.subscribe((value) => {
      current = false;
      setPrefs(value);
    });
    api
      .read()
      .then((value) => {
        if (current) setPrefs(value);
      })
      .catch(() => setError(true));
    return () => {
      current = false;
      unsubscribe();
    };
  }, []);
  if (error)
    return <main role="alert">Preferences unavailable. Restart Savant.</main>;
  if (!prefs) return null;
  return location.hash === "#currencies" ||
    location.hash === "#settings" ||
    location.hash === "#workbench" ? (
    <Settings prefs={prefs} update={setPrefs} />
  ) : (
    <Overlay prefs={prefs} />
  );
}
const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
