import { coversInputs } from "./currencyService";
import { cost as inputCost } from "./actionPrograms";
import { compareReturns as rank } from "./craftWorkflows";
import { breakEven } from "./returns";
import { outcomeTree, type Plan } from "./returnPlans";
import { balance, type BenchState } from "./sessions";
const moneyInput = (s: string) =>
  s.trim() && Number.isFinite(+s) && +s >= 0 && +s <= 1e12 ? +s : null;
type Picked = {
  group: string;
  label: string;
  method: string;
  hit: string;
  miss: string;
  recovered: string;
};
export const method = (p: Plan) =>
  p.name + (p.recovery ? " → " + p.recovery : "");

export function evaluateDraft(
  data: BenchState,
  rows: Picked[],
  plans: Plan[],
  selected: string | undefined | null,
  budget: number | null,
) {
  const snap = data.latest!,
    context = data.next,
    sale = context?.sale ?? null,
    session = data.session && !data.session.closed ? data.session : null;
  const prices = { ...data.indicative, ...data.costs };
  const quote = (n: string) => prices[n] ?? null;
  const uncertain = (n: string) =>
    !!data.indicative?.[n] || data.rateWarnings?.includes(n) || data.stale;
  const planCost = (p: Plan) => inputCost(p.inputs ?? [p.name], prices);
  const uncertainPlan = (p: Plan) =>
    !coversInputs(data.conversions, [
      ...(p.inputs ?? [p.name]),
      ...(p.recovery ? [p.recovery] : []),
    ]) || (p.inputs ?? [p.name]).some(uncertain);
  const evaluated = rows.map((r, i) => {
    const options = plans
      .filter((p) => p.group === r.group)
      .sort(
        (a, b) =>
          Number(!!uncertainPlan(a)) - Number(!!uncertainPlan(b)) ||
          Number(b.p === 1) - Number(a.p === 1) ||
          (planCost(a) ?? Infinity) - (planCost(b) ?? Infinity),
      );
    const plan = r.method
      ? options.find((p) => method(p) === r.method)
      : options[0];
    const cost = plan ? planCost(plan) : null,
      extra = plan?.recovery ? quote(plan.recovery) : 0;
    const hit = moneyInput(r.hit),
      miss = moneyInput(r.miss),
      recovered = moneyInput(r.recovered);
    const tree = plan
      ? outcomeTree(plan, cost, hit, miss, extra, recovered)
      : null;
    const tentative = !!(
      !plan?.verified ||
      uncertainPlan(plan) ||
      (plan.recovery && uncertain(plan.recovery)) ||
      context?.block ||
      context?.saleUncertain ||
      (session && balance(session).estimated)
    );
    const netMiss = plan?.recovery
      ? miss !== null && recovered !== null && extra !== null
        ? Math.max(miss, recovered - extra)
        : null
      : miss;
    const threshold =
      sale !== null && cost !== null && hit !== null && netMiss !== null
        ? breakEven(sale, cost, hit, netMiss)
        : null;
    return {
      id: String(i),
      tree,
      uncertain: tentative,
      r,
      options,
      plan,
      cost,
      extra,
      threshold,
      miss,
      recovered,
    };
  });
  const pinnedIndex = selected
    ? String(rows.findIndex((r) => r.group === selected))
    : "";
  const result = rank(sale ?? NaN, evaluated, snap.policy, budget, pinnedIndex);
  const best = result.best === null ? null : rows[Number(result.best)];
  const current =
    result.selected === null ? null : rows[Number(result.selected)];

  return { result, best, current, evaluated, uncertainPlan };
}
