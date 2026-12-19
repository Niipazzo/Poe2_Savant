import { supportsTechniques } from "./identities";
import { excluded } from "./identities";
import { legalPrograms, chance, scopeBlock, type View } from "./actionPools";
import { upgrades } from "./essences";
import type { Tree } from "./returns";

export type Plan = {
  inputs?: string[];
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
  if (supportsTechniques(view, "essence@1") && input.rarity === "Magic")
    for (const e of upgrades(input, view.blocked)) {
      const group = e.targets[0]!;
      list.push({
        name: e.name,
        group,
        effect: e.effect,
        p: 1,
        verified: !view.preview,
      });
    }
  for (const { program, pool } of legalPrograms(view)) {
    if (program.change || program.rescan) continue;
    const name = program.name;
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
        inputs: program.inputs.map((i) => i.name),
        group,
        p,
        effect: program.force
          ? "Guaranteed " + program.force
          : "Any eligible tier",
        verified: odds.kind === "Verified" || odds.kind === "Guaranteed",
      };
      list.push(option);
      // Transmutation leaves one Magic roll. An Essence may recover every miss
      // only when none of those rolls conflicts with its target or changes tags.
      if (
        supportsTechniques(view, "essence@1") &&
        program.to === "Magic" &&
        program.from === "Normal" &&
        p !== 1
      ) {
        for (const e of upgrades(input, view.blocked)) {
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
  return list.filter(
    (p) =>
      ![...(p.inputs ?? [p.name]), ...(p.recovery ? [p.recovery] : [])].some(
        (n) => excluded(view, n),
      ),
  );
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
