import type { ScreenProps } from "./main";
import { Panel } from "../../../packages/ui";
import type { Request } from "../../../packages/framework";

export function Capture({ state: s, send }: ScreenProps) {
  const view = s.capture;
  const submit = (command: Extract<Request, { op: "capture" }>["command"]) =>
    void send({ op: "capture", version: 1, token: s.token, command });
  return (
    <>
      <Panel title="Local listing capture">
        <div className="stack">
          <p>
            Enable for this run to read visible listings with Alt+5 while the
            English Search Results heading is visible in the game. Frames stay
            in memory. Parsed asks stay on this computer. Omit player details.
          </p>
          <div className="row">
            <button
              className="primary"
              onClick={() => submit({ enable: !view?.enabled })}
            >
              {view?.enabled ? "Stop capture" : "Enable Alt+5"}
            </button>
            <button onClick={() => submit(null)}>Load local asks</button>
            <small>{view?.status || "Disabled"}</small>
          </div>
        </div>
      </Panel>
      {view && (
        <Panel title="Review asking prices">
          <div className="stack">
            <p>
              Confidence measures transcription only. Repeated sightings do not
              prove a sale.
            </p>
            {view.rows.map((x) => (
              <details key={x.id + "-" + x.seen + "-" + x.pending}>
                <summary>
                  {x.name} · {x.amount} {x.unit} ·{" "}
                  {x.pending ? "Needs review" : x.grade}
                </summary>
                <p>
                  {x.league} · {x.patch} · {new Date(x.at).toLocaleString()} ·
                  Seen {x.seen} times
                </p>
                <p>{x.reasons.join(" · ")}</p>
                <form
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    submit({
                      edit: x.id,
                      name: f.get("name") as string,
                      base: f.get("base") as string,
                      level: Number(f.get("level")),
                      amount: Number(f.get("amount")),
                      unit: f.get("unit") as string,
                      mods: (f.get("mods") as string).split("\n"),
                    });
                  }}
                >
                  <div className="grid">
                    {(["name", "base", "level", "amount", "unit"] as const).map(
                      (k) => (
                        <label key={k}>
                          {k}
                          <input name={k} required defaultValue={x[k]} />
                        </label>
                      ),
                    )}
                  </div>
                  <label>
                    Modifiers
                    <textarea
                      name="mods"
                      required
                      defaultValue={x.mods.join("\n")}
                    />
                  </label>
                  <div className="row">
                    <button>Confirm corrected ask</button>
                    <button
                      type="button"
                      onClick={() => submit({ remove: x.id })}
                    >
                      Reject ask
                    </button>
                  </div>
                </form>
              </details>
            ))}
          </div>
        </Panel>
      )}
    </>
  );
}
