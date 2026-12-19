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
const pages = ["Inspect", "Limits", "Knowledge"] as const;
export type ScreenProps = {
  state: ClientState;
  send: (cmd: Request) => Promise<boolean>;
};
function Workspace() {
  const [page, go] = useState<(typeof pages)[number]>("Inspect"),
    [state, set] = useState<ClientState>(),
    [error, fail] = useState("");
  const seq = useRef(0),
    updates = useRef(0);
  async function send(cmd: Request) {
    const id = ++seq.current,
      epoch = updates.current;
    fail("");
    try {
      const reply = await window.studio.request(cmd);
      if (id !== seq.current) return false;
      if (!reply.ok) {
        if (epoch === updates.current) fail(reply.message);
        return false;
      }
      if (epoch === updates.current) set(reply.state);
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
        {pages.map((p) => (
          <button
            key={p}
            aria-current={page === p ? "page" : undefined}
            onClick={() => {
              go(p);
              fail("");
            }}
          >
            <Icon name={p} />
            {p}
          </button>
        ))}
        <h3>Tools</h3>
        {(["workbench", "currencies", "settings"] as const).map((p, i) => (
          <button
            key={p}
            onClick={() => void send({ version: 1, op: "open", page: p })}
          >
            <Icon name={i === 0 ? "Tools" : i === 1 ? "Coins" : "Settings"} />
            {p}
          </button>
        ))}
      </nav>
      <main className="stack">
        <header className="row between">
          <h1>
            {page === "Inspect"
              ? "Equipment inspection"
              : page === "Limits"
                ? "Risk limits"
                : "Game knowledge"}
          </h1>
          {state && (
            <small>
              {state.knowledge.league} · {state.profile}
            </small>
          )}
        </header>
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
            {page === "Knowledge" && <Knowledge state={state} send={send} />}
            {page === "Inspect" && <Inspect state={state} send={send} />}
          </>
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Workspace />);
