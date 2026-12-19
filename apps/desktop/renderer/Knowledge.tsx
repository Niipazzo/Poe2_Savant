import { Panel } from "../../../packages/ui";
import type { ScreenProps } from "./main";
export function Knowledge({ state: { knowledge: k }, send }: ScreenProps) {
  return (
    <Panel title={k.blocked ? "Manual Review" : "Active knowledge"}>
      <div className="stack">
        <p>{k.status}</p>
        {k.detail && <p role="alert">{k.detail}</p>}
        {Object.entries({
          "Detected build": k.build,
          "Supported version": k.version,
          "Active patch": k.patch,
          League: k.league,
          Revision: k.revision,
          Source: k.source.split(/[?#]/)[0],
          Checked: k.checked,
        }).map(([name, value]) => (
          <div key={name} className="fact">
            <small>{name}</small>
            <span>{value || "Unknown"}</span>
          </div>
        ))}
        <p>
          Recheck the installed game locally. To change knowledge, review the
          package for this build and restart Savant. Keep confirmed exclusions
          when rolling back.
        </p>
        <div>
          <button onClick={() => void send({ version: 1, op: "check" })}>
            Recheck build
          </button>
        </div>
      </div>
    </Panel>
  );
}
