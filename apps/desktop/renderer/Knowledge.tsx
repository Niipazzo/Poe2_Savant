import { Panel } from "../../../packages/ui";
import type { ScreenProps } from "./main";
export function Knowledge({
  state: { knowledge: k, review, builds, token, units, capabilities, result },
  send,
}: ScreenProps) {
  return (
    <>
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
            package for this build and activate it here or restart Savant. Keep
            confirmed exclusions when rolling back.
          </p>
          <div>
            <button onClick={() => void send({ version: 1, op: "check" })}>
              Recheck build
            </button>
          </div>
        </div>
      </Panel>
      <Panel title="Active builds">
        <div className="stack">
          <p>
            Ignored builds are excluded. Reduced factors reflect nerfs in the
            reviewed package.
          </p>
          {capabilities.includes("builds") && units.length > 0 && (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const fields = new FormData(e.currentTarget);
                void send({
                  version: 1,
                  op: "buildProfile",
                  token,
                  profile: {
                    stage: fields.get("stage") as string,
                    budget: Number(fields.get("budget")),
                    unit: fields.get("unit") as string,
                  },
                });
              }}
            >
              <label>
                Progression stage
                <input required name="stage" />
              </label>
              <label>
                Budget
                <input
                  required
                  type="number"
                  step="any"
                  min="0"
                  name="budget"
                />
              </label>
              <label>
                Budget currency
                <select name="unit">
                  {units.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.label}
                    </option>
                  ))}
                </select>
              </label>
              <button>Apply build filters</button>
              <button
                type="reset"
                onClick={() =>
                  void send({
                    version: 1,
                    op: "buildProfile",
                    token,
                    profile: null,
                  })
                }
              >
                Clear filters
              </button>
            </form>
          )}
          {result?.fitDetails?.map((f) => (
            <p key={f.id}>
              {f.id} · Score {f.score} · Missing{" "}
              {f.missing.map((a) => a.join(" or ")).join(", ") || "none"}
            </p>
          ))}
          {builds.length === 0 && <small>No active builds</small>}
          {builds.map((x) => (
            <div key={x.id} className="row between">
              <strong>{x.name}</strong>
              <span>
                {x.id} · × {x.factor}
              </span>
            </div>
          ))}
        </div>
      </Panel>
      <Panel title="Review local changes">
        {review ? (
          <div className="stack">
            <strong>
              {review.kind} · {review.source} · {review.checked}
            </strong>
            {review.removed.map((x) => (
              <p key={x}>Retire {x}</p>
            ))}
            {review.changes.length > 0 && (
              <details>
                <summary>Inspect {review.changes.length} records</summary>
                {review.changes.map((x, i) => (
                  <p key={i}>{x}</p>
                ))}
              </details>
            )}
            <small>
              Target {review.target || "Exclusions only"} · Review{" "}
              {review.digest}
            </small>
            <p>
              Confirmed exclusions remain in effect even if package validation
              fails.
            </p>
            <button
              onClick={() =>
                void send({
                  version: 1,
                  op: review.approved ? "activate" : "approve",
                  token,
                  digest: review.digest,
                })
              }
            >
              {review.approved
                ? "Activate approved changes"
                : "Approve reviewed changes"}
            </button>
          </div>
        ) : (
          <p>
            No current proposal. Stage a local review for the active revision,
            then recheck. To ignore or nerf a build, include its viability in
            the reviewed data.
          </p>
        )}
      </Panel>
    </>
  );
}
