import { supportsTechniques } from "./identities";
import { legalPrograms, type View } from "./actionPools";
import { upgrades } from "./essences";
import { excluded } from "./identities";
export type Personal = { group: string; label: string };
export function resolveGoals(view: View, personal?: Personal | null) {
  const routes: { id: string; groups: string[]; inputs: string[] }[] = [];
  if (!view.preview && view.input) {
    for (const { program, pool } of legalPrograms(view)) {
      if (program.change || program.rescan) continue;
      const groups = [
        ...new Set(
          pool.rows
            .filter((t) =>
              t.adds.every((tag) => view.input!.tags.includes(tag)),
            )
            .map((t) => t.group),
        ),
      ];
      if (groups.length)
        routes.push({
          id: program.id,
          groups,
          inputs: program.inputs.map((i) => i.name),
        });
    }
    if (
      supportsTechniques(view, "essence@1") &&
      view.input.rarity === "Magic" &&
      !view.input.restriction
    )
      for (const e of upgrades(view.input, view.blocked))
        if (!excluded(view, e.name))
          routes.push({ id: "", groups: e.targets, inputs: [e.name] });
  }
  const reachable = new Set(routes.flatMap((r) => r.groups));
  const inherited = (view.fit?.targets ?? []).filter((t) =>
    reachable.has(t.group),
  );
  const reason =
    personal && !reachable.has(personal.group)
      ? (view.blocked.includes(personal.group)
          ? "Target already present."
          : "Personal target unreachable in this pool.") +
        " Release the target to compare alternatives."
      : "";
  const targets = personal
    ? reason
      ? []
      : [{ group: personal.group, weight: 1 }]
    : inherited;
  const preferred = routes
    .filter((r) => targets.some((t) => r.groups.includes(t.group)))
    .map((r) => ({
      ...r,
      weight: targets.reduce(
        (n, t) => n + (r.groups.includes(t.group) ? t.weight : 0),
        0,
      ),
    }));
  return {
    personal: personal ?? null,
    targets,
    preferred,
    reason,
    source: personal
      ? "Personal"
      : targets.length
        ? "Reviewed builds"
        : "No preference",
  };
}
export type Goals = ReturnType<typeof resolveGoals>;
