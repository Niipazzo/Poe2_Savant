import type { ScreenProps } from "./main";
import { Panel } from "../../../packages/ui";
import { useState } from "react";
export function Settings({ state: s, send }: ScreenProps) {
  const [saved, set] = useState(false);
  const [selected, select] = useState(s.settings.scanUnits);
  const options = [...s.units].sort((a, b) => a.label.localeCompare(b.label));
  return (
    <Panel title="Compact overlay">
      <p>
        Alt+1 · Show Savant　 Alt+2 · Copy and scan hovered item　 Alt+3 ·
        Market
      </p>
      <small>
        Alt+2 replaces the clipboard while Path of Exile 2 is in front.
      </small>
      <p>Last Alt+2 scan · {s.settings.lastScan ?? "No scan this session"}</p>
      <form
        className="stack"
        onChange={() => set(false)}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void send({
            version: 1,
            token: s.token,
            op: "settings",
            ...(selected.some(Boolean)
              ? { scanUnits: selected.filter(Boolean) }
              : {}),
            size: f.get("size") as typeof s.settings.size,
            corner: f.get("corner") as typeof s.settings.corner,
            shortcut: f.has("listen") ? "Ctrl+C" : "",
          }).then(set);
        }}
      >
        <div className="grid">
          {(["size", "corner"] as const).map((k) => (
            <label key={k}>
              {k === "size" ? "Size" : "Placement"}
              <select name={k} defaultValue={s.settings[k]}>
                {(k === "size"
                  ? ["Small", "Medium", "Large"]
                  : ["Top left", "Top right", "Bottom left", "Bottom right"]
                ).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <strong>Alt+2 price currencies</strong>
        <small>
          Choose from lowest to highest. Prices switch at one whole unit of the
          next currency. Leave both higher choices off for a fixed currency.
        </small>
        <div className="grid">
          {["Base currency", "Middle currency", "High currency"].map(
            (label, i) => (
              <label key={label}>
                {label}
                <select
                  aria-label={label}
                  value={selected[i] ?? ""}
                  onChange={(e) => {
                    const next = [...selected];
                    next[i] = e.target.value;
                    select(next);
                  }}
                >
                  {i > 0 && <option value="">Off</option>}
                  {options.map((o) => (
                    <option
                      key={o.id}
                      value={o.id}
                      disabled={selected.includes(o.id) && selected[i] !== o.id}
                    >
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            ),
          )}
        </div>
        <label className="row">
          <input
            type="checkbox"
            name="listen"
            defaultChecked={s.settings.shortcut === "Ctrl+C"}
          />
          Inspect equipment I copy with Ctrl+C in the game
        </label>
        <p>
          Off by default. Savant reads a new item copy while the game is in
          front. You can always paste into Inspect.
        </p>
        {s.settings.warning && <p role="alert">{s.settings.warning}</p>}
        <div className="row">
          <button className="primary">Save settings</button>
          <button
            type="button"
            onClick={() =>
              void send({ version: 1, token: s.token, op: "preview" })
            }
          >
            Preview saved overlay
          </button>
          {saved && <span role="status">Settings saved</span>}
        </div>
      </form>
    </Panel>
  );
}
