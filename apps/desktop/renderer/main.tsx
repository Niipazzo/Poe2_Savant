import { createRoot } from "react-dom/client";
import type { Client } from "../../../packages/framework";
declare global {
  interface Window {
    studio: Client;
  }
}

import { useEffect, useRef, useState } from "react";
import { Mark, Icon } from "../../../packages/ui";
import type { Request, ClientState } from "../../../packages/framework";
import { Limits } from "./Limits";
import { Knowledge } from "./Knowledge";
import { Inspect } from "./Inspect";
import "./theme.css";
import { Settings } from "./Settings";
import { Market } from "./Market";
import { Crafting } from "./Crafting";
import { Sessions } from "./Sessions";
import { Capture } from "./Capture";
const pages = {
  Inspect: "Inspect",
  Capture: "Paste",
  Sessions: "Review",
  Crafting: "Tools",
  Market: "Coins",
  Settings: "Settings",
  Limits: "Limits",
  Knowledge: "Knowledge",
} as const;
export type ScreenProps = {
  state: ClientState;
  send: (cmd: Request) => Promise<boolean>;
};
function Workspace() {
  const [saved, notice] = useState(false);
  const [page, go] = useState<keyof typeof pages>("Inspect"),
    [state, set] = useState<ClientState>(),
    [error, fail] = useState("");
  useEffect(() => window.studio.onMarket?.(() => go("Market")), []);
  const seq = useRef(0),
    updates = useRef(0);
  async function send(cmd: Request) {
    const id = ++seq.current,
      epoch = updates.current;
    notice(false);
    fail("");
    try {
      const reply = await window.studio.request(cmd);
      if (id !== seq.current) return false;
      if (!reply.ok) {
        if (epoch === updates.current) fail(reply.message);
        return false;
      }
      if (epoch === updates.current) set(reply.state);
      if (cmd.op === "profile") notice(true);
      return true;
    } catch {
      if (id === seq.current && epoch === updates.current)
        fail("Connection lost. Reopen Savant.");
      return false;
    }
  }
  useEffect(() => {
    const off = window.studio.subscribe((s) => {
      updates.current++;
      set(s);
      fail("");
    });
    void send({ version: 1, op: "read" });
    return off;
  }, []);
  const requires: Partial<Record<keyof typeof pages, string>> = {
    Market: "market",
    Limits: "market",
    Capture: "market",
    Crafting: "crafting",
    Inspect: "inspection",
  };
  const enabled = (p: keyof typeof pages) =>
    !state || !requires[p] || state.capabilities.includes(requires[p]);
  useEffect(() => {
    if (!enabled(page)) go("Knowledge");
  }, [state, page]);
  return (
    <div
      className="shell"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          if (page === "Inspect") window.close();
          else go("Inspect");
        }
      }}
    >
      <nav>
        <div className="brand row">
          <Mark />
          Savant
        </div>
        {(Object.keys(pages) as (keyof typeof pages)[]).map((p) => (
          <button
            disabled={!enabled(p)}
            key={p}
            aria-current={page === p ? "page" : undefined}
            onClick={() => {
              notice(false);
              go(p);
              fail("");
            }}
          >
            <Icon name={pages[p]} />
            {p}
          </button>
        ))}
      </nav>
      <main className="stack" onChange={() => notice(false)}>
        <header className="row between">
          <h1>
            {page === "Inspect"
              ? "Equipment inspection"
              : page === "Limits"
                ? "Risk limits"
                : page === "Knowledge"
                  ? "Game knowledge"
                  : page}
          </h1>
          {state && (
            <small>
              {state.knowledge.league || "League unverified"} · {state.profile}
            </small>
          )}
        </header>
        {saved && page === "Limits" && <p role="status">Limits saved</p>}
        {error && <p role="alert">{error}</p>}
        {!state && !error && <p>Loading workspace…</p>}
        {state && (
          <>
            {page === "Limits" && (
              <Limits
                state={state}
                send={send}
                key={JSON.stringify([
                  state.profiles,
                  state.account,
                  state.display,
                  state.units,
                ])}
              />
            )}
            {page === "Settings" && (
              <Settings
                state={state}
                send={send}
                key={state.knowledge.revision + state.knowledge.league}
              />
            )}
            {page === "Market" && (
              <Market
                state={state}
                send={send}
                key={state.knowledge.revision + state.knowledge.league}
              />
            )}
            {page === "Crafting" && (
              <Crafting
                state={state}
                send={send}
                key={state.knowledge.revision + state.knowledge.league}
              />
            )}
            {page === "Sessions" && (
              <Sessions
                state={state}
                send={send}
                key={state.knowledge.revision + state.knowledge.league}
              />
            )}
            {page === "Capture" && (
              <Capture
                state={state}
                send={send}
                key={state.knowledge.revision + state.knowledge.league}
              />
            )}
            {page === "Knowledge" && <Knowledge state={state} send={send} />}
            {page === "Inspect" && <Inspect state={state} send={send} />}
          </>
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  location.hash === "#compact" ? <Compact /> : <Workspace />,
);

import { Verdict } from "../../../packages/ui";
function Compact() {
  const [state, set] = useState<ClientState>();
  useEffect(() => {
    let live = true;
    const off = window.studio.subscribe((s) => {
      live = false;
      set(s);
    });
    void window.studio.request({ version: 1, op: "read" }).then((r) => {
      if (live && r.ok) set(r.state);
    });
    return () => {
      live = false;
      off();
    };
  }, []);
  const r = state?.result;
  if (state?.flash) return <div className="flash">{state.flash}</div>;
  return (
    <section className="compact stack">
      <div className="row between">
        <strong>{r?.name || state?.pending || "Savant"}</strong>
        <button onClick={() => window.close()}>Dismiss</button>
      </div>
      {r ? (
        <>
          <Verdict value={r.verdict} reason={r.reason} />
          <p>
            {r.price} · {r.confidence} {r.stale && " · Stale evidence"}
          </p>
          <details>
            <summary>Evidence and costs</summary>
            <p>
              {r.source} · {r.stop}
            </p>
            {r.plans.map((p) => (
              <p key={p.id}>
                {p.name} · {p.formatted.cost} · {p.reason}
              </p>
            ))}
            {r.restrictions.join(" · ")}
          </details>
        </>
      ) : (
        <p>
          {state?.error ||
            (state?.pending
              ? "Checking evidence…"
              : "Inspect an item to see a verdict.")}
        </p>
      )}
    </section>
  );
}
