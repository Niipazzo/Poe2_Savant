import { zeroWeight } from "./pools";
import { accepts, type EvaluationId } from "./gameContext";
import type { ActiveKnowledge } from "./knowledge";
import {
  apply,
  echoName,
  start as startSession,
  same,
  stage,
  type Session,
  type Operation,
} from "./sessions";
import { rankNext } from "./nextCraft";
import type { PricedInspection } from "./pricing";
export * from "./economics";
export * from "./currencyService";
export * from "./equipmentInspection";
export * from "./pricing";
export * from "./craftWorkflows";

export function evaluationGate(key = "") {
  let current: EvaluationId = { key, token: 0 };
  return {
    get current() {
      return current;
    },
    begin(key: string) {
      current = { key, token: current.token + 1 };
      return current;
    },
    accepts: (reply: EvaluationId) => accepts(current, reply),
  };
}

export function sessionCommand(
  cmd: Operation,
  active: ActiveKnowledge,
  session: Session | null,
  result: PricedInspection | undefined,
  activeKeyForScan = result?.candidate.context?.key,
) {
  if (cmd.op === "confirm") {
    const resolve = (n: string) => active.resources.get(n)?.name ?? n;
    cmd = {
      ...cmd,
      currency: resolve(cmd.currency),
      ...(cmd.additional ? { additional: cmd.additional.map(resolve) } : {}),
    };
  }
  const candidate = result?.candidate,
    rollView = result?.view,
    advice = result?.advice,
    nextPlan = result?.value.next;
  if (
    (cmd.op === "reveal" && cmd.echo && active.blocked.has(echoName)) ||
    (cmd.op === "confirm" &&
      [cmd.currency, ...(cmd.additional ?? [])].some((n) =>
        active.blocked.has(n),
      ))
  )
    throw Error("Retired currency");
  if (cmd.op === "start") {
    if (!candidate || (session && !session.closed)) throw Error("Cannot start");
    return startSession(candidate);
  } else {
    if (!session || (session.closed && cmd.op !== "edit"))
      throw Error("No session");
    if (
      ((cmd.op === "target" && cmd.target) ||
        (cmd.op === "route" && cmd.pin !== null)) &&
      (!candidate || !same(session.current, candidate))
    )
      throw Error("Different item");
    if (
      cmd.op === "route" &&
      cmd.pin !== null &&
      (!rollView ||
        !advice ||
        !nextPlan ||
        !rankNext(rollView, advice, nextPlan).options.some(
          (o) => o.key === cmd.pin,
        ))
    )
      throw Error("Unavailable route");
    if (
      cmd.op === "target" &&
      cmd.target &&
      !rollView?.input?.tiers.some(
        (t) =>
          t.group === cmd.target?.group &&
          !zeroWeight(t) &&
          t.level <= rollView.input!.level,
      )
    )
      throw Error("Unavailable target");
    if (cmd.op === "review") {
      if (!candidate || session.pending) throw Error("No candidate");
      return stage(session, candidate);
    } else return apply(session, cmd, activeKeyForScan, active.resources);
  }
}

// Call under the same serial queue as player edits. A superseded valuation
// must leave both the live session and its restart snapshot untouched.
export async function saveEvaluation(
  previous: Session,
  next: Session,
  current: () => boolean,
  write: (session: Session) => Promise<void>,
) {
  if (!current()) return false;
  await write(next);
  if (current()) return true;
  await write(previous);
  return false;
}

import {
  inspectText,
  type Environment,
  type InspectionResult,
} from "./equipmentInspection";
import {
  priceInspection,
  type PricingRequest,
  type PricingEvidence,
} from "./pricing";
type LocalEvidence = {
  comparison?: () => PricingRequest["comparison"];
  signals?: () => string[];
};
export function finishInspection(
  scan: InspectionResult,
  request: PricingRequest,
  local: LocalEvidence = {},
) {
  const view = scan.item.pool;
  return priceInspection(scan, {
    ...request,
    ...(local.comparison && request.market.compatible
      ? { comparison: local.comparison() }
      : {}),
    ...(local.signals && view.input && !view.preview
      ? { signals: local.signals() }
      : {}),
  });
}
export async function runInspection(
  text: string,
  env: Environment,
  request: Omit<PricingRequest, "market">,
  read: (inspection: InspectionResult) => Promise<PricingEvidence>,
) {
  const scan = inspectText(text, env);
  if (scan.status !== "Item") return scan;
  const market = await read(scan.inspection);
  return {
    ...scan,
    result: finishInspection(scan.inspection, { ...request, market }),
  };
}

export * from "./valueEvidence";
