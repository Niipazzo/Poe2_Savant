import { upgrades } from "./essences";
import {
  actionPool,
  chance,
  scopeBlock,
  rolls,
  type View,
  type Action,
} from "./actionPools";
import { preview } from "./preview";
import type { Tier } from "./pools";
import type { Variant } from "./crafting";
import { bones, marks, direction, sides, bloodvials } from "./resources";
export type Config = {
  view: View;
  goal: string;
  floor: number;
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
type Choice = {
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
export function cost(names: string[], prices: Config["prices"]) {
  let total = 0;
  for (const name of names) {
    const n = prices[name];
    if (!n || n < 0 || !Number.isFinite(n)) return null;
    total += n;
  }
  return total;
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
  for (const t of s.installed) occupied[t.side]++;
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
  function add(id: string, name: string, inputs: string[], warning = "") {
    list.push({ id, name, inputs, cost: cost(inputs, c.prices), warning });
  }
  const targets = new Set<string>();
  const rare = s.rarity === "Rare";
  if (!s.marks.length && !s.echo) {
    if (s.hidden)
      add(
        "reveal",
        "Reveal at the Well",
        [],
        "Inspect the choices in game. Outcome unknown.",
      );
    if (s.hidden && !s.echo)
      add(
        "echo",
        "Use Echoes before revealing",
        ["Omen of Abyssal Echoes"],
        "One reroll of the offered choices.",
      );
    for (const variant of ["Base", "Greater", "Perfect"] as const) {
      for (const rule of rolls) {
        if (rule.from !== s.rarity) continue;
        const pool = actionPool(view, rule.id, variant);
        if (
          pool.reason ||
          !pool.rows.some((t) => t.adds.every((tag) => i.tags.includes(tag)))
        )
          continue;
        if (
          pool.rows.some(
            (t) =>
              t.group === c.goal &&
              t.level >= c.floor &&
              t.adds.every((tag) => i.tags.includes(tag)),
          )
        )
          targets.add(rule.id + (variant === "Base" ? "" : ":" + variant));
        const name = (variant === "Base" ? "" : variant + " ") + rule.name;
        add(rule.id + (variant === "Base" ? "" : ":" + variant), name, [name]);
      }
    }
    if (
      !s.hidden &&
      s.installed.length >= 2 &&
      s.installed.every((t) => !t.adds.length) &&
      s.installed.some((_, remove) => preview(view, "annul", { remove }).used)
    ) {
      add(
        "annul",
        "Orb of Annulment",
        ["Orb of Annulment"],
        "Random removal can destroy any installed roll.",
      );
    }
    if (s.rarity === "Magic" && !s.hidden) {
      for (const e of upgrades(i.category, view.blocked, i.occupied)) {
        list.push({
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
        });
      }
    }
    const bone = bones.find((b) => b.classes.split("|").includes(i.category));
    const open = sides.filter((side) => i.occupied[side] < 3);
    if (rare && !s.hidden && bone && open.length) {
      add("reserve", "Reserve with " + bone.name, [bone.name]);
      if (open.length === 2)
        for (const side of open)
          add("reserve:" + side, "Reserve a " + side.toLowerCase(), [
            bone.name,
            "Omen of " + direction(side) + " Necromancy",
          ]);
    }
  }
  if (s.echo)
    add(
      "reveal",
      "Reveal after Echoes",
      [],
      "The chosen modifier needs a real scan.",
    );
  if (s.marks.length)
    add(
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
              "blood:" + index + ":" + b.name,
              "Mark " + t.name + " · " + b.name,
              [],
              "One Bloodmark. Confirm eligibility at the bench.",
            );
      });
  }
  add("stop", "Stop and keep item", []);
  // Match a target directly when possible. Never default to destructive recovery.
  if (!s.hidden && !s.marks.length) {
    const best =
      list.find((a) => targets.has(a.id)) ??
      (s.installed.some((t) => t.group === c.goal) || rare
        ? list.at(-1)
        : (list.find(
            (a) =>
              a.id === "regal" || a.id === "augment" || a.id === "transmute",
          ) ?? list.at(-1)));
    if (best) list.unshift(...list.splice(list.indexOf(best), 1));
  }
  return list.filter((choice) =>
    choice.inputs.every((name) => !view.unavailable?.includes(name)),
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
  if (s.rarity === "Normal") return "Transmute";
  if (s.rarity === "Magic")
    return s.installed.length === 1 ? "Augment or reassess" : "Regal or stop";
  const side = c.view.input?.tiers.find((t) => t.group === c.goal)?.side;
  return side &&
    s.installed.filter((t) => t.side === side).length <
      (c.view.input?.category === "Jewels" ? 2 : 3)
    ? "Check Exalted Orb outcomes"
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
  const [id, arg, detail] = action.id.split(":");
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
  if (id === "stop")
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
  } else if (id === "echo")
    push("Reroll choices once", "Prepared", { echo: true });
  else if (id === "reveal")
    push(
      "Unverified " + s.hidden + " · rescan chosen roll",
      "Unknown",
      { stop: "Reveal needs a scan · no assumed roll" },
      null,
    );
  else if (id === "reserve") {
    const open = sides.filter(
      (side) => i.occupied[side] < 3 && (!arg || side === arg),
    );
    for (const side of open)
      push(
        "Hidden " + side,
        "Reserved",
        { hidden: side },
        open.length === 1 ? 1 : null,
      );
  } else if (id === "mark" || id === "blood") {
    const index = Number(arg),
      blood = id === "blood";
    const name = blood
      ? detail!
      : marks.find((f) => f.classes.split("|").includes(i.category))!.names[
          Number(detail)
        ]!;
    push("Planned " + name + " on " + s.installed[index]!.name, "Prepared", {
      marks: [...s.marks, { index, name, blood }],
    });
  } else if (id === "reforge") {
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
  } else if (id === "annul") {
    s.installed.forEach((t, remove) => {
      const p = preview(view, "annul", { remove });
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
  } else {
    const pool = actionPool(view, id as Action, (arg ?? "Base") as Variant);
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
      const p = odds?.value ?? null;
      shown += p ?? 0;
      push(
        t.name + " · " + t.lines.join(" / "),
        result,
        {
          installed: [...s.installed, t],
          original: [...s.original, null],
          rarity: rolls.find((r) => r.id === id)!.to,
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

export function preferredGoal(groups: string[], blocked: string[]) {
  return (
    ["MovementVelocity", "LocalEnergyShieldPercent", "IncreasedLife"].find(
      (g) => groups.includes(g) && !blocked.includes(g),
    ) ??
    groups[0] ??
    ""
  );
}
export function openSlots(state: State, category: string, side: string) {
  const cap = state.rarity === "Magic" ? 1 : category === "Jewels" ? 2 : 3;
  return (
    cap -
    state.installed.filter((t) => t.side === side).length -
    Number(state.hidden === side) -
    Number(state.forced?.side === side)
  );
}
