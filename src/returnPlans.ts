import {
  actionPool,
  chance,
  rolls,
  scopeBlock,
  type View,
} from "./actionPools";
import { upgrades } from "./essences";
import type { Tree } from "./returns";

export type Plan = {
  name: string;
  group: string;
  effect: string;
  p: number | null;
  verified: boolean;
  recovery?: string;
};
export function plans(view: View) {
  const input = view.input;
  const list: Plan[] = [];
  if (!input || scopeBlock(view)) return list;
  if (input.rarity === "Magic")
    for (const e of upgrades(input.category, view.blocked, input.occupied)) {
      const group =
        e.targets.find((g) =>
          input.tiers.some((t) => t.group === g && t.side === e.side),
        ) ?? e.targets[0]!;
      list.push({
        name: e.name,
        group,
        effect: e.effect,
        p: 1,
        verified: !view.preview,
      });
    }
  for (const r of rolls) {
    if (input.rarity !== r.from) continue;
    for (const grade of ["Base", "Greater", "Perfect"] as const) {
      const pool = actionPool(view, r.id, grade);
      if (pool.reason) continue;
      const name = (grade === "Base" ? "" : grade + " ") + r.name;
      for (const group of new Set(
        pool.rows
          .filter((t) => t.adds.every((tag) => input.tags.includes(tag)))
          .map((t) => t.group),
      )) {
        const odds = chance(pool, group);
        if (odds.value === 0) continue;
        const p = odds.value;
        const option = {
          name,
          group,
          p,
          effect: "Any eligible tier",
          verified: odds.kind === "Verified" || odds.kind === "Guaranteed",
        };
        list.push(option);
        // Transmutation leaves one Magic roll. An Essence may recover every miss
        // only when none of those rolls conflicts with its target or changes tags.
        if (r.id === "transmute" && p !== 1) {
          for (const e of upgrades(
            input.category,
            view.blocked,
            input.occupied,
          )) {
            if (
              !e.targets.includes(group) ||
              pool.rows.some(
                (t) =>
                  t.group !== group &&
                  (e.targets.includes(t.group) || t.adds.length),
              )
            )
              continue;
            list.push({
              ...option,
              effect: "Miss → " + e.name + " · " + e.effect,
              recovery: e.name,
            });
          }
        }
      }
    }
  }
  return list;
}
export function outcomeTree(
  plan: Plan,
  cost: number | null,
  hit: number | null,
  miss: number | null,
  extra: number | null,
  recovered: number | null,
): Tree | null {
  if (cost === null || plan.p === null || hit === null) return null;
  const branches: { p: number; next: Tree }[] = [
    { p: plan.p, next: { value: hit, success: true } },
  ];
  if (plan.p < 1) {
    if (plan.recovery) {
      if (extra === null || recovered === null || miss === null) return null;
      if (recovered - extra <= miss)
        return {
          cost,
          branches: [
            ...branches,
            { p: 1 - plan.p, next: { value: miss, success: false } },
          ],
        };
      branches.push({
        p: 1 - plan.p,
        next: {
          cost: extra,
          branches: [{ p: 1, next: { value: recovered, success: true } }],
        },
      });
    } else {
      if (miss === null) return null;
      branches.push({ p: 1 - plan.p, next: { value: miss, success: false } });
    }
  }
  return { cost, branches };
}
