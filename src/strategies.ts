import {
  mechanics,
  reference,
  type CraftScope,
  type Equipment,
} from "./crafting";
import type { Summary } from "./catalogue";

import {
  starter,
  describe,
  decide,
  type Outcome,
  type Strategy,
} from "./strategyRules";
function describeBoots(item: Equipment, summary: Summary, strategy: Strategy) {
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
  if (item.rarity === "Magic" && full && item.level < strategy.minimumLevel)
    return {
      title: "Magic slots full",
      reason:
        known +
        "Both Magic slots are full. Upgrading keeps this speed roll. The target requires item level " +
        strategy.minimumLevel +
        ".",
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
  strategy: Strategy | null = starter,
) {
  const { actions, issue, context } = mechanics(item, summary, scope, conflict);
  const mismatch =
    issue ??
    (!strategy || item.category !== strategy.category
      ? "No beginner route for this class."
      : item.level < strategy.minimumLevel
        ? "This route requires item level " +
          strategy.minimumLevel +
          " or higher."
        : null);
  const description =
    (mismatch ||
      (item.rarity === "Rare" &&
        summary.open &&
        summary.open.Prefix <= 1 &&
        summary.open.Suffix <= 1)) &&
    !context.error &&
    strategy
      ? describeBoots(item, summary, strategy)
      : null;
  const proposal =
    mismatch || !strategy
      ? {
          outcome: "unknown" as const,
          reason: description?.reason ?? mismatch ?? "No active strategy.",
          action: undefined,
        }
      : decide(strategy, item, summary);
  const next =
    actions.find(
      (a) =>
        !a.reason &&
        ("action:" + a.id === proposal.action || a.id === proposal.action),
    ) ?? null;
  const unavailable = !!proposal.action && !next;
  const decision = unavailable
    ? {
        outcome: "unknown" as const,
        reason: "Required action unavailable. Manual Review.",
      }
    : proposal;
  // A legal upgrade is independent of the starter route and its profitability.
  const upgrades: { name: string; effect: string }[] = [];
  const upgrade = actions.find(
    (a) => a.from === "Magic" && a.to === "Rare" && !a.reason,
  );
  if (upgrade) {
    upgrades.push({ name: upgrade.name, effect: "Add one random modifier" });
  }
  return {
    upgrades,
    unresolved: summary.lines.some((line) => line.group === null),
    fullRare:
      item.rarity === "Rare" &&
      summary.open?.Prefix === 0 &&
      summary.open.Suffix === 0,
    title: description?.title,
    reference,
    context,
    actions,
    issue,
    strategy: mismatch || unavailable || !strategy ? null : describe(strategy),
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
    before.strategy.id !== after.strategy.id ||
    before.strategy.revision !== after.strategy.revision ||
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
