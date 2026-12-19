import { useState } from "react";
import { Panel } from "../../../packages/ui";
import type { ScreenProps } from "./main";
export function Limits({ state: s, send }: ScreenProps) {
  const [profile, choose] = useState(s.profile),
    [account, accountIn] = useState(s.account),
    [display, showIn] = useState(s.display),
    [message, status] = useState("");
  const current = s.options.find((o) => o.profile === profile)!;
  const choices = (
    <>
      <option value="" disabled>
        Choose currency
      </option>
      {s.units.map((u) => (
        <option key={u.id} value={u.id}>
          {u.label}
        </option>
      ))}
    </>
  );
  const label = (id: string) =>
    s.units.find((u) => u.id === id)?.label ?? (id || "Unavailable");
  return (
    <Panel title="Profile and currencies">
      <form
        className="stack"
        onChange={() => status("")}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          void send({
            version: 1,
            op: "profile",
            profile,
            token: s.token,
            account,
            display,
            limits: {
              trade: Number(data.get("trade")),
              profit: Number(data.get("profit")),
              investment: Number(data.get("investment")),
              roi: Number(data.get("roi")),
              loss: Number(data.get("loss")),
            },
          }).then((ok) => {
            if (ok) status("Saved");
          });
        }}
      >
        {s.unresolved && (
          <p role="alert">
            A currency is unavailable. Select current currencies and replace
            affected amounts before relying on advice.
          </p>
        )}
        <label>
          Profile
          <select
            value={profile}
            onChange={(e) => choose(e.target.value as typeof profile)}
          >
            {s.options.map((o) => (
              <option key={o.profile}>{o.profile}</option>
            ))}
          </select>
        </label>
        <div className="grid">
          <label>
            Account in
            <select
              required
              value={account}
              onChange={(e) => accountIn(e.target.value)}
            >
              {choices}
            </select>
          </label>
          <label>
            Display in
            <select
              required
              value={display}
              onChange={(e) => showIn(e.target.value)}
            >
              {choices}
            </select>
          </label>
        </div>
        <p>
          Enter amounts in {label(account)}. Changing currency leaves historical
          records unchanged.
        </p>
        <div className="grid" key={profile + ":" + account}>
          {(["trade", "investment", "profit", "roi", "loss"] as const).map(
            (k, i) => {
              const source =
                k === "loss" || k === "roi" ? null : current.sources[k];
              const different =
                source !== null && (!source || source !== account);
              return (
                <label key={k}>
                  {
                    [
                      "Minimum trade",
                      "Maximum investment",
                      "Minimum profit",
                      "Minimum return (%)",
                      "Maximum loss chance (%)",
                    ][i]
                  }
                  <input
                    name={k}
                    required
                    min={0}
                    max={k === "loss" ? 100 : undefined}
                    type="number"
                    step="any"
                    defaultValue={different ? "" : current.values[k]}
                  />
                  {different && (
                    <small>
                      Previous limit · {current.values[k]} {label(source)}
                    </small>
                  )}
                </label>
              );
            },
          )}
        </div>
        <div className="row">
          <button
            className="primary"
            disabled={
              !s.units.some((u) => u.id === account) ||
              !s.units.some((u) => u.id === display)
            }
          >
            Save limits
          </button>
          <span role="status">{message}</span>
        </div>
      </form>
    </Panel>
  );
}
