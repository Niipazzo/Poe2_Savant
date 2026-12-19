import type { Equipment } from "./crafting";
import type { Summary } from "./catalogue";
export type Outcome =
  "progress" | "success" | "partial" | "failure" | "unknown";
export type Strategy = {
  priority?: number | undefined;
  kind: "strategy";
  id: string;
  requires: string[];
  revision: number;
  name: string;
  category: string;
  minimumLevel: number;
  goals: {
    id: string;
    label: string;
    groups: string[];
    minimum: number;
    unit: string;
  }[];
  rules: {
    rarity: string;
    met: string[];
    missing: string[];
    open?: "Prefix" | "Suffix" | undefined;
    action?: string | undefined;
    outcome: Outcome;
    reason: string;
  }[];
};
import content from "./bundledCrafting.json" with { type: "json" };
export const starter = content.starter as Strategy;
export function decide(strategy: Strategy, item: Equipment, summary: Summary) {
  const met = new Set(
    strategy.goals
      .filter((goal) =>
        summary.lines.some(
          (line, i) =>
            line.group &&
            goal.groups.includes(line.group) &&
            (item.mods[i]?.values[0] ?? -Infinity) >= goal.minimum,
        ),
      )
      .map((g) => g.id),
  );
  const rule = strategy.rules.find(
    (r) =>
      r.rarity === item.rarity &&
      r.met.every((id) => met.has(id)) &&
      r.missing.every((id) => !met.has(id)) &&
      (!r.open || summary.open?.[r.open]),
  );
  if (!rule)
    return {
      outcome: "unknown" as const,
      reason: "No verified route for these rolls.",
      action: undefined,
    };
  const reason = strategy.goals.reduce(
    (s, g) => s.replaceAll("{" + g.id + "}", String(g.minimum)),
    rule.reason,
  );
  return { outcome: rule.outcome, reason, action: rule.action };
}
export function describe(strategy: Strategy) {
  const { id, revision, name, category, minimumLevel } = strategy;
  return {
    id,
    revision,
    name,
    category,
    minimumLevel,
    target:
      strategy.goals
        .map((g) => g.minimum + g.unit + "+ " + g.label)
        .join(", ") + ".",
  };
}
