import { resolveGoals, type Personal } from "./goals";
import { buildFit } from "./buildKnowledge";
import { guidanceActions } from "./actionPools";
import {
  knowledgeScope,
  resolveContext,
  type GameVersion,
} from "./gameContext";
import type { ActiveKnowledge } from "./knowledge";
import { resolvePool, selectPool } from "./pools";
import { analyse } from "./catalogue";
import {
  factsFor,
  effectivePool,
  reconcileModifiers,
  variant,
  type Sample,
} from "./reconciliation";
import type { Pool } from "./pools";
import {
  evidenceId,
  type Evidence,
  revised,
  evaluateEvidence,
} from "./evidence";
import { guide } from "./strategies";
import { parseItem } from "./parser";
import type { Equipment } from "./crafting";
import type { Scope } from "./prices";

export type Environment = {
  overlays?: ReadonlyMap<string, Pool>;
  profile?: import("./decisions").BuildSelection | null;
  personal?: Personal | null;
  active: ActiveKnowledge & { diagnostic?: string };
  game: GameVersion | undefined;
  scope: Scope;
};
export function inspectionContext(env: Environment, scan?: Equipment) {
  const { active, game, scope, overlays } = env;
  const pool = selectPool(
    [effectivePool(active.pool, scan, scanScope(env), overlays)],
    knowledgeScope(game, scope),
  );
  const context = resolveContext(game, scope, pool?.revision ?? "", scan ?? {});
  const blocked =
    scan && active.blockedBases.has(scan.category + ":" + scan.base);
  return {
    ...context,
    unavailable: [...active.blocked],
    error: blocked ? "Retired equipment base. Manual Review." : context.error,
  };
}
export function scanScope(env: Environment) {
  return {
    league: env.scope.league,
    patch: env.game?.build ? "build:" + env.game.build : env.scope.patch,
  };
}
export function journalReport(item: Equipment, env: Environment) {
  const context = inspectionContext(env, item);
  const rules = knowledgeScope(env.game, env.scope);
  const supported = !context.error && !env.active.diagnostic;
  return evaluateEvidence(
    supported && item.patch === env.scope.patch
      ? { ...item, patch: rules.patch }
      : item,
    supported ? rules : env.scope,
    supported
      ? [effectivePool(env.active.pool, item, scanScope(env), env.overlays)]
      : [],
    false,
    scanScope(env),
  );
}
// The immutable game copies are the durable observation log. Rebuild projections
// from originals, never from earlier reconciled checks or pasted inspections.
export function reconcileScans(
  env: Environment,
  rows: Evidence[],
  only?: Equipment,
) {
  const scope = scanScope(env);
  const overlays = new Map(only ? env.overlays : undefined);
  const updates: Evidence[] = [];
  if (!env.game || inspectionContext(env).error || env.active.diagnostic)
    return { overlays: new Map<string, Pool>(), updates };
  if (only) overlays.delete(variant(only));
  const groups = new Map<string, (Sample & { row: Evidence })[]>();
  for (const row of rows) {
    if (
      row.trustedScan ||
      row.scope.patch !== scope.patch ||
      row.scope.league !== scope.league ||
      row.id !== evidenceId(row.text, scope)
    )
      continue;
    const item = parseItem(row.text, env.active.acquisition);
    if (
      item.status !== "Item" ||
      inspectionContext(env, item).error ||
      (only && variant(item) !== variant(only))
    )
      continue;
    const key = variant(item),
      list = groups.get(key) ?? [];
    list.push({ item, id: row.id, at: row.at, row });
    groups.set(key, list);
  }
  for (const [key, items] of groups) {
    const book = reconcileModifiers(env.active.pool, scope, items);
    if (book !== env.active.pool) overlays.set(key, book);
    const current = { ...env, overlays };
    for (const { item, row } of items) {
      const report = journalReport(item, current);
      if (
        report.id !== row.id ||
        !report.checks.length ||
        report.revision === "none"
      )
        continue;
      const next = revised(row, report);
      const facts = factsFor(book, row.id, env.active.pool.revision);
      if (
        next !== row ||
        JSON.stringify(row.facts ?? []) !== JSON.stringify(facts)
      )
        updates.push({ ...next, facts });
    }
  }
  return { overlays, updates };
}
export function inspectText(text: string, env: Environment) {
  const parsed = parseItem(text, env.active.acquisition);
  return parsed.status === "Item"
    ? { status: "Item" as const, inspection: inspectEquipment(parsed, env) }
    : parsed;
}
export function inspectEquipment(result: Equipment, env: Environment) {
  const { active } = env;
  const book = effectivePool(active.pool, result, scanScope(env), env.overlays);
  const pools = [book];
  const scope = inspectionContext(env, result);
  const rules = knowledgeScope(env.game, scope);
  const ruleItem =
    rules.patch !== scope.patch && result.patch === scope.patch
      ? { ...result, patch: rules.patch }
      : result;
  const summary = analyse(result, active.book, book.mods);
  const evidenceReport = evaluateEvidence(
    ruleItem,
    rules,
    scope.error ? [] : pools,
  );
  const modifierConflict =
    book.mods.some((m) => m.local?.status === "Conflicting") ||
    summary.lines.some((l) => l.conflict || l.ambiguous) ||
    evidenceReport.checks.some(
      (c) => c.state === "Conflict" || c.reason === "Ambiguous definition",
    );
  const missingEvidence = evidenceReport.checks.some(
    (c) =>
      c.state === "Pending" &&
      (rules.patch !== scope.patch ||
        result.mods.some(
          (m, i) => m.instance === c.instance && !summary.lines[i]?.group,
        )),
  );
  const preview = !!scope.error;
  const pool = resolvePool(
    preview ? [] : pools,
    ruleItem,
    rules,
    modifierConflict,
  );
  const baseView = {
    techniques:
      active.acquisition.classes.get(result.category)?.techniques ?? [],
    fit: buildFit(active.builds, pool, { ...scope, ...rules }, env.profile),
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
    : { ...scope, ...rules, legalActions: guidanceActions(rollView) };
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
      guide(ruleItem, summary, mechanics, modifierConflict, strategy),
    );
  const guidance =
    candidates.find((g) => g.strategy && g.outcome !== "unknown") ??
    candidates.find((g) => g.strategy) ??
    candidates[0] ??
    guide(ruleItem, summary, mechanics, modifierConflict, null);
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
    book.revision +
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
