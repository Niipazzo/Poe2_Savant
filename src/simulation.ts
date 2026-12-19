import { container } from "./identities";
import { supportsTechniques } from "./identities";
import { excluded } from "./identities";
import { capacity } from "./identities";
import { upgrades } from "./essences";
import { legalPrograms, chance, scopeBlock, type View } from "./actionPools";
import {
  defaultPrograms,
  selectionId,
  cost,
  type Program,
} from "./actionPrograms";
export { cost };
import { specialized, preview } from "./preview";
import type { Tier } from "./pools";

import { bones, marks, direction, sides, bloodvials } from "./resources";
export type Config = {
  view: View;
  goal: string;
  floor: number;
  conversions?: Record<string, import("./currencyService").Conversion>;
  prices: Record<string, number | null>;
  uncertain: string[];
  limit: number;
};
type Side = Tier["side"];
type Mark = { index: number; name: string; blood: boolean };
export type State = {
  forced?: { effect: string; side: Side };
  installed: Tier[];
  original: (string | null)[];
  rarity: string;
  hidden: Side | null;
  echo: boolean;
  marks: Mark[];
  spent: number | null;
  used: string[];
  mass: number | null;
  estimated: boolean;
  stop: string;
  visited: string[];
};
type Operation =
  | {
      kind:
        | "stop"
        | "reveal"
        | "echo"
        | "reforge"
        | "remove"
        | "program"
        | "guarantee";
    }
  | { kind: "reserve"; side?: Side }
  | { kind: "mark"; mark: Mark };
type Choice = {
  operation: Operation;
  program?: Program;
  search?: "roll" | "recovery" | "guaranteed";
  id: string;
  name: string;
  inputs: string[];
  cost: number | null;
  warning: string;
  essence?: ReturnType<typeof upgrades>[number];
};
type Result =
  | "Hit"
  | "Partial"
  | "Miss"
  | "Reserved"
  | "Recovery"
  | "Unknown"
  | "Prepared"
  | "Stopped";
type Branch = { label: string; result: Result; state: State; next: string };
export type Expansion = {
  actions: Choice[];
  action: Choice | undefined;
  branches: Branch[];
  unknown: number | null;
  unexplored: number | null;
  reason: string;
};
export function startTree(c: Config): State {
  const i = c.view.input;
  return {
    original: i?.original ?? [],
    installed: i?.installed ?? [],
    rarity: i?.rarity ?? "",
    hidden: null,
    echo: false,
    marks: [],
    spent: 0,
    used: [],
    mass: 1,
    estimated: false,
    stop: scopeBlock(c.view),
    visited: [],
  };
}
function key(s: State) {
  return JSON.stringify([
    s.rarity,
    s.installed.map((t) => t.id).sort(),
    s.hidden,
    s.echo,
    s.marks,
  ]);
}
function rebuild(c: Config, s: State): View {
  const input = c.view.input!;
  const occupied = { Prefix: 0, Suffix: 0 };
  for (const t of s.installed)
    if (!container(input, s.rarity, t.group)) occupied[t.side]++;
  if (s.hidden) occupied[s.hidden]++;
  return {
    ...c.view,
    blocked: s.installed.map((t) => t.group),
    input: { ...input, installed: s.installed, rarity: s.rarity, occupied },
  };
}
export function choices(c: Config, s: State) {
  const list: Choice[] = [];
  if (s.stop || !c.view.input) return list;
  const view = rebuild(c, s),
    i = view.input!;
  function add(
    operation: Operation,
    id: string,
    name: string,
    inputs: string[],
    warning = "",
    extra: Partial<Choice> = {},
  ) {
    list.push({
      operation,
      id,
      name,
      inputs,
      cost: cost(inputs, c.prices),
      warning,
      ...extra,
    });
  }
  const targets = new Set<string>();
  const rare = s.rarity === "Rare";
  if (!s.marks.length && !s.echo) {
    if (s.hidden)
      add(
        { kind: "reveal" },
        "reveal",
        "Reveal at the Well",
        [],
        "Inspect the choices in game. Outcome unknown.",
      );
    if (s.hidden && !s.echo)
      add(
        { kind: "echo" },
        "echo",
        "Use Echoes before revealing",
        ["Omen of Abyssal Echoes"],
        "One reroll of the offered choices.",
      );
    for (const { program, pool, id } of legalPrograms(view)) {
      if (
        !program.change &&
        pool.rows.some(
          (t) =>
            t.group === c.goal &&
            t.level >= c.floor &&
            t.adds.every((tag) => i.tags.includes(tag)),
        )
      )
        targets.add(id);
      add(
        { kind: "program" },
        id,
        program.name,
        program.inputs.map((i) => i.name),
        program.change
          ? "Protected rolls · verify and rescan"
          : (program.rescan ?? ""),
        {
          program,
          ...(!program.rescan && !program.change
            ? { search: "roll" as const }
            : program.change?.sequential && !s.hidden
              ? { search: "recovery" as const }
              : {}),
        },
      );
    }
    if (!s.hidden)
      for (const program of view.actions ?? defaultPrograms) {
        if (!program.sequence) continue;
        const id = selectionId(program);
        if (
          program.change
            ? !s.installed.some(
                (_, remove) => preview(view, id, { remove }).choices.length,
              )
            : !preview(view, id).choices.length
        )
          continue;
        add(
          { kind: "program" },
          id,
          program.name,
          program.inputs.map((i) => i.name),
          "Verify the completed action and rescan.",
          { program },
        );
      }
    for (const removal of specialized.filter((x) => x.mode === "remove"))
      if (
        !s.hidden &&
        s.installed.length >= 2 &&
        s.installed.every((t) => !t.adds.length) &&
        s.installed.some(
          (_, remove) => preview(view, removal.id, { remove }).used,
        )
      ) {
        add(
          { kind: "remove" },
          removal.id,
          removal.name,
          [removal.name],
          "Random removal can destroy any installed roll.",
          { search: "recovery" },
        );
      }
    if (s.rarity === "Magic" && !s.hidden) {
      for (const e of upgrades(i, view.blocked)) {
        list.push({
          operation: { kind: "guarantee" },
          id: "essence:" + e.name,
          name: e.name,
          inputs: [e.name],
          cost: cost([e.name], c.prices),
          warning:
            "Magic → Rare · guaranteed " +
            e.side.toLowerCase() +
            " · " +
            e.effect,
          essence: e,
          ...(e.targets.includes(c.goal) && c.floor === 0
            ? { search: "guaranteed" as const }
            : {}),
        });
      }
    }
    const bone = bones.find((b) => b.classes.split("|").includes(i.category));
    const open = sides.filter(
      (side) => i.occupied[side] < capacity(i, i.rarity)[side],
    );
    if (rare && !s.hidden && bone && open.length) {
      add({ kind: "reserve" }, "reserve", "Reserve with " + bone.name, [
        bone.name,
      ]);
      if (open.length === 2)
        for (const side of open)
          add(
            { kind: "reserve", side },
            "reserve:" + side,
            "Reserve a " + side.toLowerCase(),
            [bone.name, "Omen of " + direction(side) + " Necromancy"],
          );
    }
  }
  if (s.echo)
    add(
      { kind: "reveal" },
      "reveal",
      "Reveal after Echoes",
      [],
      "The chosen modifier needs a real scan.",
    );
  if (s.marks.length)
    add(
      { kind: "reforge" },
      "reforge",
      "Commit reforge",
      s.marks.map((m) => m.name),
      "Last chance to change marks. Reforging is irreversible.",
    );
  if (rare && !s.hidden) {
    const family = marks.find((f) => f.classes.split("|").includes(i.category));
    if (family)
      s.installed.forEach((t, index) => {
        if (s.marks.some((m) => m.index === index)) return;
        for (const [k, name] of family.names.entries()) {
          if (i.level < [0, 35, 50][k]!) continue;
          add(
            { kind: "mark", mark: { index, name, blood: false } },
            "mark:" + index + ":" + k,
            "Mark " + t.name + " · " + name,
            [],
            "Planned only. Replacement locks on reforge.",
          );
        }
        if (
          i.level >= 65 &&
          t.side === "Suffix" &&
          !s.marks.some((m) => m.blood)
        )
          for (const b of bloodvials.filter((b) =>
            b.classes.split("|").includes(i.category),
          ))
            add(
              { kind: "mark", mark: { index, name: b.name, blood: true } },
              "blood:" + index + ":" + b.name,
              "Mark " + t.name + " · " + b.name,
              [],
              "One Bloodmark. Confirm eligibility at the bench.",
            );
      });
  }
  add({ kind: "stop" }, "stop", "Stop and keep item", []);
  // Match a target directly when possible. Never default to destructive recovery.
  if (!s.hidden && !s.marks.length) {
    const best =
      list.find((a) => targets.has(a.id)) ??
      (s.installed.some((t) => t.group === c.goal) || rare
        ? list.at(-1)
        : (list.find((a) => a.search === "roll") ?? list.at(-1)));
    if (best) list.unshift(...list.splice(list.indexOf(best), 1));
  }
  return list.filter(
    (choice) =>
      (choice.operation.kind === "program" ||
        choice.operation.kind === "stop" ||
        supportsTechniques(
          view,
          choice.operation.kind === "mark" ||
            choice.operation.kind === "reforge"
            ? "mark@1"
            : choice.operation.kind === "guarantee"
              ? "essence@1"
              : choice.operation.kind === "remove"
                ? "removal@1"
                : "reveal@1",
        )) &&
      (choice.operation.kind !== "mark" ||
        !excluded(view, choice.operation.mark.name)) &&
      choice.inputs.every((name) => !excluded(view, name)),
  );
}
function guidance(c: Config, s: State) {
  if (s.stop) return s.stop;
  if (s.marks.length) return "Review all marks before committing";
  if (s.hidden)
    return (
      "Check reserved " +
      s.hidden.toLowerCase() +
      " · reveal or fill remaining slots"
    );
  if (s.installed.some((t) => t.group === c.goal && t.level >= c.floor))
    return "Keep the target roll";
  if (s.installed.some((t) => t.group === c.goal))
    return "Keep partial roll or inspect removal risk";
  if (s.rarity !== "Rare")
    return "Compare eligible actions or keep this result";
  const side = c.view.input?.tiers.find((t) => t.group === c.goal)?.side;
  return side &&
    s.installed.filter((t) => t.side === side).length <
      (c.view.input ? capacity(c.view.input, s.rarity)[side] : 3)
    ? "Compare eligible additions"
    : "Target side full · stop or inspect removal risk";
}
export function expand(
  c: Config,
  s: State,
  selection?: string,
  cancelled = () => false,
): Expansion {
  const actions = choices(c, s);
  const action = selection
    ? actions.find((a) => a.id === selection)
    : actions[0];
  const out: Expansion = {
    actions,
    action,
    branches: [],
    unknown: 0,
    unexplored: 0,
    reason: s.stop,
  };
  if (!action || !c.view.input) {
    out.reason ||= "No longer eligible";
    return out;
  }
  const view = rebuild(c, s),
    i = view.input!;
  const op = action.operation;
  const visited = [...s.visited, key(s)];
  const push = (
    label: string,
    result: Result,
    change: Partial<State>,
    prob: number | null = 1,
  ) => {
    const next: State = {
      ...s,
      ...change,
      visited,
      used: [...s.used, ...action.inputs],
      spent:
        s.spent === null || action.cost === null ? null : s.spent + action.cost,
      mass: s.mass === null || prob === null ? null : s.mass * prob,
    };
    if (!next.stop && visited.includes(key(next)))
      next.stop = "Repeated state · stop";
    if (!next.stop && visited.length >= 10) next.stop = "Depth limit · stop";
    if (prob === null || s.mass === null) out.unknown = s.mass;
    out.branches.push({ label, result, state: next, next: guidance(c, next) });
  };
  if (cancelled()) {
    out.reason = "Cancelled";
    out.unexplored = s.mass;
    return out;
  }
  if (op.kind === "stop")
    push("Keep current state", "Stopped", { stop: "Stopped by player" });
  else if (action.essence) {
    const { effect, side, targets } = action.essence;
    const matches = targets.includes(c.goal);
    push(effect, matches ? (c.floor === 0 ? "Hit" : "Unknown") : "Miss", {
      forced: { effect, side },
      rarity: "Rare",
      stop:
        "Guaranteed " +
        side.toLowerCase() +
        " · rescan for actual roll" +
        (matches && c.floor > 0 ? " · modifier level unverified" : ""),
    });
  } else if (op.kind === "echo")
    push("Reroll choices once", "Prepared", { echo: true });
  else if (op.kind === "reveal")
    push(
      "Unverified " + s.hidden + " · rescan chosen roll",
      "Unknown",
      { stop: "Reveal needs a scan · no assumed roll" },
      null,
    );
  else if (op.kind === "reserve") {
    const open = sides.filter(
      (side) =>
        i.occupied[side] < capacity(i, i.rarity)[side] &&
        (!op.side || side === op.side),
    );
    for (const side of open)
      push(
        "Hidden " + side,
        "Reserved",
        { hidden: side },
        open.length === 1 ? 1 : null,
      );
  } else if (op.kind === "mark") {
    const { index, name, blood } = op.mark;
    push("Planned " + name + " on " + s.installed[index]!.name, "Prepared", {
      marks: [...s.marks, { index, name, blood }],
    });
  } else if (op.kind === "reforge") {
    push(
      "Fractured · replacement tiers unknown",
      "Unknown",
      {
        original: s.original.filter(
          (_, index) => !s.marks.some((m) => m.index === index),
        ),
        marks: [],
        installed: s.installed.filter(
          (_, index) => !s.marks.some((m) => m.index === index),
        ),
        stop: "Reforge is irreversible · rescan before continuing",
      },
      null,
    );
  } else if (op.kind === "remove") {
    s.installed.forEach((t, remove) => {
      const p = preview(view, action.id, { remove });
      if (p.used)
        push(
          "Lose " + t.name,
          t.group === c.goal ? "Miss" : "Recovery",
          {
            installed: p.after,
            original: s.original.filter((_, k) => k !== remove),
          },
          null,
        );
    });
  } else if (action.program?.sequence) {
    const limit = Math.min(160, c.limit);
    let work = 0;
    const walk = (ids: string[], remove?: number): boolean => {
      if (
        cancelled() ||
        out.branches.length >= limit ||
        ++work > Math.max(32, limit * 16)
      ) {
        out.reason = cancelled() ? "Cancelled" : "Branch limit";
        out.unexplored = null;
        return false;
      }
      const p = preview(view, action.id, { ids, remove });
      if (p.used) {
        const added = p.after.filter((_, k) => p.originalIndices[k] === null);
        push(
          added.map((t) => t.name).join(" + "),
          added.some((t) => t.group === c.goal && t.level >= c.floor)
            ? "Hit"
            : "Unknown",
          {
            installed: p.after,
            rarity: p.rarity ?? s.rarity,
            stop: p.stop,
            original: p.originalIndices.map((k) =>
              k === null ? null : (s.original[k] ?? null),
            ),
          },
          p.mass,
        );
      } else
        for (const choice of p.choices)
          if (!walk([...ids, choice.id], remove)) return false;
      return true;
    };
    if (action.program.change) {
      for (const index of s.installed.keys()) if (!walk([], index)) break;
    } else walk([]);
  } else if (action.program?.change) {
    const { mode } = action.program.change;
    const stop = "Verify " + mode + " in game and rescan before continuing.";
    if (mode === "remove" || mode === "replace") {
      s.installed.forEach((t, remove) => {
        const p = preview(view, action.id, { remove });
        if (action.program?.change?.sequential) {
          for (const choice of p.choices) {
            const result = preview(view, action.id, {
              remove,
              ids: [choice.id],
            });
            if (cancelled() || out.branches.length >= Math.min(160, c.limit)) {
              out.reason = cancelled() ? "Cancelled" : "Branch limit";
              out.unexplored = null;
              return;
            }
            if (result.used)
              push(
                "Replace " + t.name + " with " + choice.name,
                choice.group === c.goal && choice.level >= c.floor
                  ? "Hit"
                  : "Recovery",
                {
                  stop: result.stop,
                  installed: result.after,
                  original: result.originalIndices.map((k) =>
                    k === null ? null : (s.original[k] ?? null),
                  ),
                },
                result.mass,
              );
          }
          return;
        }
        if (mode === "remove" ? p.used : p.choices.length)
          push(
            "Lose " + t.name,
            "Unknown",
            {
              stop,
              ...(mode === "remove"
                ? {
                    installed: p.after,
                    original: s.original.filter((_, k) => k !== remove),
                  }
                : {}),
            },
            null,
          );
      });
    } else push(stop, "Unknown", { stop }, null);
  } else if (action.program?.rescan) {
    push(
      action.program.rescan,
      "Unknown",
      { stop: action.program.rescan },
      null,
    );
  } else if (action.program) {
    const pool = legalPrograms(view).find(
      (entry) => entry.id === action.id,
    )!.pool;
    const priority = (t: Tier) =>
      t.group !== c.goal ? 2 : t.level >= c.floor ? 0 : 1;
    const sorted = pool.rows
      .slice()
      .sort((a, b) => priority(a) - priority(b) || b.level - a.level);
    const sample = sorted[0];
    const proof =
      sample && chance(pool, sample.group, i.model, undefined, sample.id);
    const known = proof && proof.value !== null && !s.hidden;
    if (!known) {
      out.unknown = s.mass;
      out.reason = s.hidden
        ? "Hidden modifier · candidate rolls only, blocking group unknown."
        : (proof?.reason ?? "Unknown pool");
    }
    let shown = 0;
    for (const t of sorted) {
      if (cancelled() || out.branches.length >= Math.min(160, c.limit)) {
        if (!known) out.unexplored = null;
        out.reason +=
          (out.reason ? " · " : "") +
          (cancelled()
            ? "Cancelled"
            : "Branch limit · " +
              out.branches.length +
              " of " +
              sorted.length +
              " shown");
        break;
      }
      if (t.adds.some((tag) => !i.tags.includes(tag))) continue;
      // Commit only a choice the interactive transition accepts.
      const transition = preview(view, action.id, { ids: [t.id] });
      if (!transition.used) {
        out.reason = transition.reason;
        out.unknown = s.mass;
        continue;
      }
      const odds = known
        ? chance(pool, t.group, i.model, undefined, t.id)
        : undefined;
      if (odds?.value === 0) continue;
      const result = s.hidden
        ? "Unknown"
        : priority(t) === 0
          ? "Hit"
          : priority(t) === 1
            ? "Partial"
            : "Miss";
      const p = known ? transition.mass : null;
      shown += p ?? 0;
      push(
        t.name + " · " + t.lines.join(" / "),
        result,
        {
          installed: transition.after,
          original: [...s.original, null],
          rarity: transition.rarity ?? action.program.to,
          estimated: s.estimated || odds?.kind === "Estimated",
          stop: result === "Hit" ? "Stop · target reached" : "",
        },
        p,
      );
    }

    if (known)
      out.unexplored = s.mass === null ? null : Math.max(0, 1 - shown) * s.mass;
  }
  return out;
}

export function preferredGoal(
  groups: string[],
  blocked: string[],
  targets: import("./buildKnowledge").BuildFit["targets"] = [],
) {
  return (
    [
      ...targets.map((t) => t.group),
      "MovementVelocity",
      "LocalEnergyShieldPercent",
      "IncreasedLife",
    ].find((g) => groups.includes(g) && !blocked.includes(g)) ??
    groups[0] ??
    ""
  );
}
export function openSlots(
  state: State,
  category: string,
  side: string,
  rareSlots?: number,
  states?: import("./identities").ItemState[],
) {
  const cap = capacity(
    {
      category,
      ...(rareSlots ? { rareSlots } : {}),
      ...(states ? { states } : {}),
    },
    state.rarity,
  )[side === "Prefix" ? "Prefix" : "Suffix"];
  return (
    cap -
    state.installed.filter((t) => t.side === side).length -
    Number(state.hidden === side) -
    Number(state.forced?.side === side)
  );
}
