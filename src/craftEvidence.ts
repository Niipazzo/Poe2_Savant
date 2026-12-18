import {
  balance,
  compatible,
  effectiveSteps,
  same,
  type Session,
  type Snapshot,
} from "./sessions";
import { rolls } from "./actionPools";

export function routeBudget(session: Session | null, latest: Snapshot) {
  if (!session || session.closed) return latest.policy.investment;
  if (session.pending || !same(session.current, latest)) return null;
  const b = balance(session);
  if (b.remaining === null) return null;
  return (
    Math.min(session.initial.policy.investment, latest.policy.investment) -
    b.spent
  );
}

// Rebuild from corrected events on demand. These are candidates for later validation, never weights.
function affixes(item: Snapshot["item"]) {
  const groups = new Map<number, { type: string; lines: string[] }>();
  for (const m of item.mods) {
    if (!m.type) return null;
    const group = groups.get(m.instance) ?? {
      type: m.type,
      lines: [] as string[],
    };
    if (group.type !== m.type) return null;
    group.lines.push(JSON.stringify([m.tier, m.text]));
    groups.set(m.instance, group);
  }
  return [...groups.values()]
    .map(({ type, lines }) => ({
      type,
      key: JSON.stringify([type, lines.sort()]),
    }))
    .sort((a, b) => a.key.localeCompare(b.key));
}
export function observations(s: Session) {
  const rows = effectiveSteps(s);
  if (rows.some((e) => e.kind === "gap")) return [];
  return rows.flatMap((e) => {
    const { before, after, currency } = e;
    if (
      e.kind !== "attempt" ||
      !after ||
      !currency ||
      e.quantity !== 1 ||
      e.additional?.length ||
      !compatible(before, after) ||
      before.source !== "game" ||
      !before.scope.patch ||
      !before.scope.league ||
      before.item.restrictions.length ||
      after.item.restrictions.length
    )
      return [];
    const rule = rolls.find(
      (r) =>
        r.name === currency.replace(/^(Greater|Perfect) /, "") &&
        r.from === before.item.rarity &&
        r.to === after.item.rarity,
    );
    if (!rule) return [];
    const prior = affixes(before.item),
      delta = affixes(after.item);
    if (!prior || !delta || delta.length !== prior.length + 1) return [];
    for (const roll of prior) {
      const index = delta.findIndex((d) => d.key === roll.key);
      if (index < 0) return [];
      delta.splice(index, 1);
    }
    if (!["Prefix", "Suffix"].includes(delta[0]!.type)) return [];
    return [
      {
        id: s.id + "/" + e.step,
        at: e.at,
        patch: before.scope.patch,
        league: before.scope.league,
        base: before.item.base,
        category: before.item.category,
        level: before.item.level,
        rarity: before.item.rarity,
        prior,
        currency,
        added: delta[0]!,
      },
    ];
  });
}
