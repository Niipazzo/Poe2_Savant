import { resolveGoals, type Personal } from "./goals";
import { buildFit } from "./buildKnowledge";
import { guidanceActions } from "./actionPools";
import { resolveContext, type GameVersion } from "./gameContext";
import type { ActiveKnowledge } from "./knowledge";
import { resolvePool, selectPool } from "./pools";
import { analyse } from "./catalogue";
import { evaluateEvidence } from "./evidence";
import { guide } from "./strategies";
import { parseItem } from "./parser";
import type { Equipment } from "./crafting";
import type { Scope } from "./prices";

export type Environment = {
  profile?: import("./decisions").BuildSelection | null;
  personal?: Personal | null;
  active: ActiveKnowledge;
  game: GameVersion | undefined;
  scope: Scope;
};
export function inspectionContext(
  { active, game, scope }: Environment,
  scan?: Equipment,
) {
  const pool = selectPool([active.pool], scope);
  const context = resolveContext(game, scope, pool?.revision ?? "", scan ?? {});
  const blocked =
    scan && active.blockedBases.has(scan.category + ":" + scan.base);
  return {
    ...context,
    unavailable: [...active.blocked],
    error: blocked ? "Retired equipment base. Manual Review." : context.error,
  };
}
export function inspectText(text: string, env: Environment) {
  const parsed = parseItem(text, env.active.acquisition);
  return parsed.status === "Item"
    ? { status: "Item" as const, inspection: inspectEquipment(parsed, env) }
    : parsed;
}
export function inspectEquipment(result: Equipment, env: Environment) {
  const { active } = env;
  const pools = [active.pool];
  const scope = inspectionContext(env, result);
  const summary = analyse(result, active.book);
  const evidenceReport = evaluateEvidence(
    result,
    scope,
    scope.error ? [] : pools,
  );
  const modifierConflict =
    summary.lines.some((l) => l.conflict || l.ambiguous) ||
    evidenceReport.checks.some(
      (c) => c.state === "Conflict" || c.reason === "Ambiguous definition",
    );
  const missingEvidence = evidenceReport.checks.some(
    (c) =>
      c.state === "Pending" &&
      result.mods.some(
        (m, i) => m.instance === c.instance && !summary.lines[i]?.group,
      ),
  );
  const preview = !!scope.error;
  const pool = resolvePool(
    preview ? [] : pools,
    result,
    scope,
    modifierConflict,
  );
  const baseView = {
    techniques:
      active.acquisition.classes.get(result.category)?.techniques ?? [],
    fit: buildFit(active.builds, pool, scope, env.profile),
    recipes: active.recipes,
    actions: active.actions,
    ...pool,
    retired: [...active.retired],
    resources: [...new Set(active.resources.values())],
    unavailable: [...active.blocked],
    preview,
    reason: scope.error ?? pool.reason,
  };

  const goals = resolveGoals(baseView, env.personal);
  const rollView = { ...baseView, goals };
  const mechanics = scope.error
    ? scope
    : { ...scope, legalActions: guidanceActions(rollView) };
  const score = (s: (typeof active.strategies)[number]) =>
    goals.targets.reduce(
      (n, t) =>
        n + (s.goals.some((g) => g.groups.includes(t.group)) ? t.weight : 0),
      0,
    );
  const candidates = active.strategies
    .slice()
    .sort((a, b) => score(b) - score(a))
    .map((strategy) =>
      guide(result, summary, mechanics, modifierConflict, strategy),
    );
  const guidance =
    candidates.find((g) => g.strategy && g.outcome !== "unknown") ??
    candidates.find((g) => g.strategy) ??
    candidates[0] ??
    guide(result, summary, mechanics, modifierConflict, null);
  const item = {
    ...result,
    pool: rollView,
    checks: evidenceReport.checks,
    summary,
    ...(summary.base || result.category === "Boots" ? { guidance } : {}),
  };
  const explanation =
    result.itemText +
    "\n\nSavant · " +
    active.pool.revision +
    "\n" +
    JSON.stringify({
      pool: {
        checks: evidenceReport.checks,
        context: pool.context,
        revision: pool.revision,
        preview,
        candidates: pool.rows.length,
        reason: pool.reason,
      },
      base: summary.base,
      slots: summary.open,
      mods: summary.lines.map((l, i) => [
        result.mods[i]?.text,
        l.group,
        l.conflict,
      ]),
      goals: {
        source: goals.source,
        targets: goals.targets,
        reason: goals.reason,
      },
      strategies: candidates.map((g) => [g.strategy?.id, g.outcome, g.reason]),
      route: item.guidance?.outcome,
      reason: item.guidance?.reason,
      issue: item.guidance?.issue,
    });

  return {
    item,
    scan: result,
    guidance,
    candidates,
    context: scope,
    scope: env.scope,
    game: env.game,
    modifierConflict,
    missingEvidence,
    explanation,
    active,
  };
}
export type InspectionResult = ReturnType<typeof inspectEquipment>;
