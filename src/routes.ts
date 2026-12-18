import { modifierFloor } from "./crafting";
import { choices, expand, type Config, type State } from "./simulation";
type Path = {
  first: string;
  steps: string[];
  cost: number | null;
  inputs: string[];
  risk: boolean;
  guaranteed: boolean;
  floor: number;
  uncertain: boolean;
};
export type Search = { paths: Path[]; reason: string };
type Node = { state: State; steps: string[]; first: string; risk: boolean };
export function discover(
  c: Config,
  start: State,
  remaining: number | null,
  cancelled = () => false,
): Search {
  const paths: Path[] = [];
  const stop = (reason: string) => ({ paths, reason });
  if (start.stop) return stop(start.stop);
  if (start.marks.length || start.hidden || start.echo)
    return stop("Finish the pending mechanic and rescan.");
  if (start.installed.some((t) => t.group === c.goal && t.level >= c.floor))
    return stop("Target reached · keep this roll.");
  if (remaining === null)
    return stop(
      "Manual Review · confirm the current item and outstanding costs in Session.",
    );
  if ((start.spent ?? 0) >= remaining)
    return stop("Stop · investment limit reached.");
  const queue: Node[] = [{ state: start, steps: [], first: "", risk: false }];
  const seen = new Map<string, number>();
  const found = new Set<string>();
  let work = 0,
    limited = false,
    over = false;
  const config = { ...c, limit: Math.min(16, c.limit) };
  search: while (queue.length) {
    const { state, steps, first, risk } = queue.shift()!;
    if (cancelled())
      return stop("Cancelled or time limit · incomplete search.");
    const key = JSON.stringify([
      state.rarity,
      state.installed.map((t) => t.id).sort(),
      steps.length,
      first,
      risk,
    ]);
    const spent = state.spent ?? Infinity;
    const knownSpend =
      state.spent ??
      state.used.reduce((n, name) => n + (c.prices[name] ?? 0), 0);
    if (seen.has(key) && seen.get(key)! <= spent) continue;
    seen.set(key, spent);
    const actions = choices(config, state)
      .filter((a) =>
        /^(transmute|augment|regal|exalt|annul|essence)(:|$)/.test(a.id),
      )
      .sort((a, b) => (a.cost ?? Infinity) - (b.cost ?? Infinity));
    for (const action of actions) {
      if (
        action.essence &&
        (!action.essence.targets.includes(c.goal) || c.floor > 0)
      )
        continue;
      if (++work > 60 || cancelled()) {
        limited = true;
        break search;
      }
      const id = first || action.id;
      if (found.has(id)) continue;
      if (
        knownSpend >= remaining ||
        knownSpend + (action.cost ?? 0) > remaining
      ) {
        over = true;
        continue;
      }
      if (action.id === "annul" && risk) continue;
      const page = expand(config, state, action.id, cancelled);
      if (page.reason) limited = true;
      for (const b of page.branches) {
        const next = b.state;
        const route = [...steps, action.name + " → " + b.label];
        if (b.result === "Hit") {
          const uncertain =
            next.spent === null ||
            next.used.some((n) => c.uncertain.includes(n));
          const [roll, grade] = action.id.split(":");
          paths.push({
            floor: modifierFloor(
              roll,
              grade === "Greater" || grade === "Perfect" ? grade : "Base",
            ),
            guaranteed: !!action.essence && steps.length === 0,
            first: id,
            steps: route,
            cost: next.spent,
            inputs: next.used,
            risk,
            uncertain,
          });
          found.add(id);
          break;
        }
        if (next.stop) continue;
        if (b.result === "Partial") {
          limited = true;
          continue;
        }
        if (route.length >= 3 || queue.length >= 32) {
          limited = true;
          continue;
        }
        queue.push({
          state: next,
          steps: route,
          first: id,
          risk: risk || action.id === "annul",
        });
      }
    }
  }
  paths.sort(
    (a, b) =>
      Number(a.uncertain) - Number(b.uncertain) ||
      Number(a.risk) - Number(b.risk) ||
      Number(b.guaranteed) - Number(a.guaranteed) ||
      (a.cost ?? Infinity) - (b.cost ?? Infinity),
  );
  return stop(
    [
      limited ? "Incomplete search" : "Core actions only",
      over ? "Over-budget branches omitted" : "",
      paths.length
        ? "Possible paths · up to 3 actions"
        : "No route found · keep item or review manually",
    ]
      .filter(Boolean)
      .join(" · "),
  );
}
