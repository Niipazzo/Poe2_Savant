import {
  mechanics,
  reference,
  type Currency,
  type Equipment,
} from "./crafting";
import type { Summary } from "./catalogue";

const boots = {
  id: "boots.speed-resist-life",
  revision: 1,
  name: "Speed, resistance and life",
  target: "30%+ movement speed, 30%+ in one elemental resistance and 80+ life.",
  minimumLevel: 65,
};
type Outcome = "progress" | "success" | "partial" | "failure" | "unknown";
type Decision = { outcome: Outcome; reason: string; action?: Currency["id"] };

function evaluate(item: Equipment, summary: Summary): Decision {
  const has = (group: string, minimum: number) =>
    summary.lines.some(
      (line, i) =>
        line.group === group && (item.mods[i]?.values[0] ?? 0) >= minimum,
    );
  const speed = has("MovementVelocity", 30);
  const resist = ["Cold", "Lightning", "Fire"].some((element) =>
    has(element + "Resistance", 30),
  );
  const life = has("IncreasedLife", 80);
  if (item.rarity === "Rare") {
    if (speed && resist && life)
      return {
        outcome: "success",
        reason: "All three targets met. This route is complete.",
      };
    if (speed && resist)
      return {
        outcome: "partial",
        reason:
          "Speed and resistance met. Life is below target. This route ends at Rare.",
      };
    return {
      outcome: "failure",
      reason: "Missing target speed or resistance. This route ends at Rare.",
    };
  }
  if (item.rarity === "Normal")
    return {
      outcome: "progress",
      action: "transmute",
      reason: "Aim for speed or an elemental resistance on the first roll.",
    };
  if (speed && resist)
    return {
      outcome: "progress",
      action: "regal",
      reason: "Both magic targets met. Try once for 80+ life, then stop.",
    };
  if (speed && summary.open?.Suffix)
    return {
      outcome: "progress",
      action: "augment",
      reason: "Aim for 30%+ fire, cold or lightning resistance.",
    };
  if (resist && summary.open?.Prefix)
    return {
      outcome: "progress",
      action: "augment",
      reason: "Aim for 30%+ movement speed.",
    };
  return {
    outcome: "failure",
    reason:
      !speed && !summary.open?.Prefix
        ? "The prefix missed 30% movement speed. Save the next orb."
        : "The suffix missed 30% elemental resistance. Save the next orb.",
  };
}
export function guide(item: Equipment, summary: Summary) {
  const { actions, issue } = mechanics(item, summary);
  const mismatch =
    issue ??
    (item.category !== "Boots"
      ? "No beginner route for this class."
      : item.level < boots.minimumLevel
        ? "30% movement speed requires item level 65 or higher."
        : null);
  const decision: Decision = mismatch
    ? { outcome: "unknown", reason: mismatch }
    : evaluate(item, summary);
  const next =
    actions.find((a) => !a.reason && a.id === decision.action) ?? null;
  return {
    reference,
    actions,
    issue,
    strategy: mismatch ? null : boots,
    next,
    outcome: decision.outcome,
    reason: decision.reason,
    snapshot: {
      base: item.base,
      level: item.level,
      rarity: item.rarity,
      league: item.league,
      patch: item.patch,
      fixed: [
        ...item.properties.filter((p) => /^(Sockets|Quality):/.test(p)),
        ...item.mods
          .filter((m) => ["Implicit", "Enchant", "Rune"].includes(m.type ?? ""))
          .map((m) => [m.type, m.text].join("|")),
      ]
        .sort()
        .join("\n"),
      mods: summary.lines
        .flatMap((line, i) =>
          line.group ? [line.group + "|" + item.mods[i]?.text] : [],
        )
        .sort(),
    },
  };
}
export type Guidance = ReturnType<typeof guide>;

// Compatibility evidence for a session, never proof of identity or spending.
export function compareStep(
  before: Guidance,
  after: Guidance,
): Outcome | "unchanged" {
  const a = before.snapshot,
    b = after.snapshot;
  if (
    !before.strategy ||
    !after.strategy ||
    a.fixed !== b.fixed ||
    a.level !== b.level ||
    a.base !== b.base ||
    a.league !== b.league ||
    a.patch !== b.patch
  )
    return "unknown";
  if (a.rarity === b.rarity && a.mods.join("\n") === b.mods.join("\n"))
    return "unchanged";
  if (
    before.next?.to !== b.rarity ||
    b.mods.length !== a.mods.length + 1 ||
    !a.mods.every((m) => b.mods.includes(m))
  )
    return "unknown";
  return after.outcome;
}
