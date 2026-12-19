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
    rarity: "Normal" | "Magic" | "Rare";
    met: string[];
    missing: string[];
    open?: "Prefix" | "Suffix" | undefined;
    action?: string | undefined;
    outcome: Outcome;
    reason: string;
  }[];
};
export const starter: Strategy = {
  kind: "strategy",
  id: "boots.speed-resist-life",
  requires: [],
  revision: 1,
  name: "Speed, resistance and life",
  category: "Boots",
  minimumLevel: 65,
  goals: [
    {
      id: "speed",
      groups: ["MovementVelocity"],
      minimum: 30,
      label: "movement speed",
      unit: "%",
    },
    {
      id: "resist",
      groups: ["FireResistance", "ColdResistance", "LightningResistance"],
      minimum: 30,
      label: "in one elemental resistance",
      unit: "%",
    },
    {
      id: "life",
      groups: ["IncreasedLife"],
      minimum: 80,
      label: "life",
      unit: "",
    },
  ],
  rules: [
    {
      rarity: "Rare",
      met: ["speed", "resist", "life"],
      missing: [],
      outcome: "success",
      reason: "All three targets met. This route is complete.",
    },
    {
      rarity: "Rare",
      met: ["speed", "resist"],
      missing: ["life"],
      outcome: "partial",
      reason:
        "Speed and resistance met. Life is below target. This route ends at Rare.",
    },
    {
      rarity: "Rare",
      met: [],
      missing: [],
      outcome: "failure",
      reason: "Missing target speed or resistance. This route ends at Rare.",
    },
    {
      rarity: "Normal",
      met: [],
      missing: [],
      outcome: "progress",
      action: "action:transmute",
      reason: "Aim for speed or an elemental resistance on the first roll.",
    },
    {
      rarity: "Magic",
      met: ["speed", "resist"],
      missing: [],
      outcome: "progress",
      action: "action:regal",
      reason: "Both magic targets met. The final roll targets {life}+ life.",
    },
    {
      rarity: "Magic",
      met: ["speed"],
      missing: ["resist"],
      open: "Suffix",
      outcome: "progress",
      action: "action:augment",
      reason: "Aim for {resist}%+ fire, cold or lightning resistance.",
    },
    {
      rarity: "Magic",
      met: ["resist"],
      missing: ["speed"],
      open: "Prefix",
      outcome: "progress",
      action: "action:augment",
      reason: "Aim for {speed}%+ movement speed.",
    },
    {
      rarity: "Magic",
      met: [],
      missing: ["speed"],
      outcome: "failure",
      reason:
        "The prefix missed {speed}% movement speed. This route ends here.",
    },
    {
      rarity: "Magic",
      met: [],
      missing: [],
      outcome: "failure",
      reason:
        "The suffix missed {resist}% elemental resistance. This route ends here.",
    },
  ],
};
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
