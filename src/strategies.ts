import {
  mechanics,
  reference,
  type Currency,
  type CraftScope,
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
      reason: "Both magic targets met. The final roll targets 80+ life.",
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
        ? "The prefix missed 30% movement speed. This route ends here."
        : "The suffix missed 30% elemental resistance. This route ends here.",
  };
}
function describeBoots(item: Equipment, summary: Summary) {
  const slots = summary.open;
  if (
    item.category !== "Boots" ||
    !slots ||
    !summary.base ||
    summary.locked ||
    summary.lines.some((line) => line.conflict)
  )
    return null;
  const stats = summary.lines.flatMap((line, i) => {
    const roll = item.mods[i]?.values[0];
    if (roll === undefined) return [];
    if (line.group === "MovementVelocity") return [roll + "% movement speed"];
    if (line.group?.endsWith("Resistance"))
      return [
        roll +
          "% " +
          line.group.replace("Resistance", "").toLowerCase() +
          " resistance",
      ];
    return [];
  });
  const known = stats.length ? stats.join(" and ") + ". " : "";
  const full = slots.Prefix + slots.Suffix === 0;
  if (item.rarity === "Magic" && full && item.level < boots.minimumLevel)
    return {
      title: "Magic slots full",
      reason:
        known +
        "Both Magic slots are full. Upgrading keeps this speed roll. The 30% target requires item level 65.",
    };
  if (item.rarity !== "Rare") return null;
  if (full)
    return {
      title: "Rare · All slots filled",
      reason:
        known +
        "All six affixes are occupied" +
        (item.restrictions.includes("Desecrated")
          ? ", including a desecrated modifier"
          : "") +
        ". Check the as-is value before replacing any modifier.",
    };
  return {
    title: "Rare · Open affixes",
    reason:
      known +
      "The beginner route ends at Rare. Check the value of the existing rolls before adding another affix.",
  };
}
export function guide(
  item: Equipment,
  summary: Summary,
  scope?: CraftScope,
  conflict = false,
) {
  const { actions, issue, context } = mechanics(item, summary, scope, conflict);
  const mismatch =
    issue ??
    (item.category !== "Boots"
      ? "No beginner route for this class."
      : item.level < boots.minimumLevel
        ? "30% movement speed requires item level 65 or higher."
        : null);
  const description =
    (mismatch ||
      (item.rarity === "Rare" &&
        summary.open &&
        summary.open.Prefix <= 1 &&
        summary.open.Suffix <= 1)) &&
    !context.error
      ? describeBoots(item, summary)
      : null;
  const decision: Decision = mismatch
    ? { outcome: "unknown", reason: description?.reason ?? mismatch }
    : evaluate(item, summary);
  const next =
    actions.find((a) => !a.reason && a.id === decision.action) ?? null;
  // A legal upgrade is independent of the starter route and its profitability.
  const upgrades: { name: string; effect: string }[] = [];
  if (actions.some((a) => a.id === "regal" && !a.reason)) {
    if (
      item.category === "Boots" &&
      !summary.blocked.includes("IncreasedLife")
    ) {
      upgrades.push(
        { name: "Essence of the Body", effect: "+80–99 maximum Life" },
        {
          name: "Greater Essence of the Body",
          effect: "+100–119 maximum Life",
        },
      );
    }
    upgrades.push({ name: "Regal Orb", effect: "Add one random modifier" });
  }
  return {
    upgrades,
    unresolved: summary.lines.some((line) => line.group === null),
    fullRare:
      item.rarity === "Rare" &&
      summary.open?.Prefix === 0 &&
      summary.open.Suffix === 0,
    title: description?.title,
    reference: {
      ...reference,
      patch: context.error ? reference.patch : context.patch || reference.patch,
    },
    context,
    actions,
    issue,
    strategy: mismatch ? null : boots,
    next,
    outcome: decision.outcome,
    reason: description?.reason ?? decision.reason,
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
