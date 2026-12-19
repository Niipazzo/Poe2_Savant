import { container, layout } from "./identities";
import type { Equipment } from "./crafting";
import { legalPrograms, type View } from "./actionPools";
import type { Tier } from "./pools";

// Exact comparable states ignore the generated item name. Never extrapolate
// one observed roll to a range or assume a distribution inside a tier.
export function stateKey(
  item: Equipment,
  view: View,
  addition?: { tier: Tier; rarity: string },
  range = false,
) {
  const i = view.input;
  if (
    !i ||
    view.preview ||
    i.restriction ||
    i.installed.length !== i.rolled.length
  )
    return;
  const rarity = addition?.rarity ?? i.rarity;
  const tiers = addition ? [...i.installed, addition.tier] : i.installed;
  if (
    !layout(
      i,
      rarity,
      tiers.map((t) => t.group),
    )
  )
    return;
  const containers = tiers
    .flatMap((t) => {
      const c = container(i, rarity, t.group);
      return c ? [JSON.stringify([t.id, c.id])] : [];
    })
    .sort();
  const rolls = i.installed.map((t, index) =>
    JSON.stringify([t.id, i.rolled[index]]),
  );
  if (addition) {
    const t = addition.tier;
    if (
      !t.bounds.length ||
      (!range && t.bounds.some(([a, b]) => a !== b)) ||
      t.adds.length
    )
      return;
    rolls.push(
      JSON.stringify([
        t.id,
        range ? { bounds: t.bounds } : t.bounds.map(([n]) => n),
      ]),
    );
  }
  const groups = new Map<number, number>();
  return JSON.stringify([
    i.category,
    i.base,
    i.level,
    addition?.rarity ?? i.rarity,
    item.properties,
    item.restrictions,
    item.mods
      .filter((m) => ["Implicit", "Enchant", "Rune"].includes(m.type ?? ""))
      .map((m) => {
        if (!groups.has(m.instance)) groups.set(m.instance, groups.size);
        return [m.type, groups.get(m.instance), m.text];
      }),
    rolls.sort(),
    ...(containers.length ? [containers] : []),
  ]);
}
export function reviewedPaths(view: View) {
  return legalPrograms(view).flatMap(({ program, pool }) =>
    program.coverage && !program.change && !program.rescan
      ? [{ program, pool, coverage: program.coverage }]
      : [],
  );
}
export function comparableKeys(item: Equipment, view: View) {
  return [
    ...new Set(
      reviewedPaths(view).flatMap(({ program, pool }) =>
        pool.rows.flatMap(
          (tier) => stateKey(item, view, { tier, rarity: program.to }) ?? [],
        ),
      ),
    ),
  ];
}
