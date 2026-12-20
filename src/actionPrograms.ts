import { currencies, type Variant } from "./crafting";
export const rolls = [
  ...currencies,
  { id: "exalt", name: "Exalted Orb", from: "Rare", to: "Rare" },
] as const;
type Rarity = string;
type Effect = {
  op: string;
  version?: number | undefined;
  value: string | number;
};
type Coverage = {
  follow?: { tier: string; action: string } | undefined;
  source: string;
  ids: string[];
};
export type Sequence = {
  count: number;
  follow: string;
  contract: "omen@1" | "removal@1";
};
export type Definition = {
  sequence?: Sequence | undefined;
  coverage?: Coverage | undefined;
  id: string;
  name: string;
  from: Rarity;
  costs: string[];
  conditions: { level: number; categories: string[]; tags: string[] };
  effects: Effect[];
};
export type Change = "remove" | "replace" | "reroll" | "catalyst";
export type Instruction =
  | { kind: "protect"; group: string }
  | { kind: "place"; container: string }
  | { kind: "force"; group: string }
  | { kind: "change"; mode: Change; target: string }
  | { kind: "rarity"; to: string }
  | { kind: "side"; side: "Prefix" | "Suffix" }
  | { kind: "ceiling"; max: number }
  | { kind: "add"; floor: number }
  | { kind: "rescan"; reason: string };
// Only trusted code supplies handlers. IPC carries their data output, never callbacks.
type Operation = (value: Effect["value"]) => Instruction;
export type OperationRegistry = ReadonlyMap<string, Operation>;
export const operations: OperationRegistry = new Map<string, Operation>([
  [
    "protect",
    (v) => {
      if (typeof v !== "string" || !v.trim())
        throw Error("Invalid protected group");
      return { kind: "protect", group: v };
    },
  ],
  [
    "place@2",
    (value) => {
      if (typeof value !== "string" || !value.trim())
        throw Error("Missing container group");
      return { kind: "place", container: value };
    },
  ],
  [
    "force",
    (v) => {
      if (typeof v !== "string" || !v.trim())
        throw Error("Missing forced group");
      return { kind: "force", group: v };
    },
  ],
  ...(["remove", "replace", "reroll", "catalyst"] as const).map(
    (mode): [string, Operation] => [
      mode,
      (v) => {
        if (
          typeof v !== "string" ||
          !v.trim() ||
          (mode !== "catalyst" && v !== "any")
        )
          throw Error("Invalid operation target");
        return { kind: "change", mode, target: v };
      },
    ],
  ),
  [
    "rarity",
    (value) => {
      if (typeof value !== "string" || !value.trim() || value === "Normal")
        throw Error("Invalid rarity");
      return { kind: "rarity", to: value };
    },
  ],
  [
    "ceiling",
    (v) => {
      if (typeof v !== "number" || !Number.isSafeInteger(v) || v < 1)
        throw Error("Invalid level ceiling");
      return { kind: "ceiling", max: v };
    },
  ],
  [
    "add",
    (value) => {
      if (
        typeof value !== "number" ||
        !Number.isSafeInteger(value) ||
        value < 0
      )
        throw Error("Invalid floor");
      return { kind: "add", floor: value };
    },
  ],
  [
    "side",
    (value) => {
      if (value !== "Prefix" && value !== "Suffix") throw Error("Invalid side");
      return { kind: "side", side: value };
    },
  ],
  [
    "rescan",
    (value) => {
      if (typeof value !== "string" || !value.trim())
        throw Error("Missing stop reason");
      return { kind: "rescan", reason: value };
    },
  ],
]);
export type Program = Pick<
  Definition,
  "id" | "name" | "from" | "conditions"
> & {
  sequence?: Sequence;
  inputs: { id: string; name: string }[];
  to: Rarity;
  coverage?: Coverage;
  floor: number;
  container?: string;
  ceiling?: number;
  side?: "Prefix" | "Suffix";
  force?: string;
  protectedGroups?: string[];
  change?: { mode: Change; target: string; sequential?: boolean };
  rescan?: string;
};
export function compileAction(
  d: Definition,
  lookup: (id: string) => string,
  registry = operations,
): Program {
  const { id, name, from, conditions } = d;
  const inputs = d.costs.map((id) => ({ id, name: lookup(id) }));
  const plan: Program = {
    id,
    name,
    from,
    conditions,
    inputs,
    ...(d.sequence ? { sequence: d.sequence } : {}),
    ...(d.coverage ? { coverage: d.coverage } : {}),
    to: from,
    floor: 0,
  };
  let terminal = false;
  for (const effect of d.effects) {
    // An unversioned record is permanently v1, never the latest installed handler.
    const version = effect.version ?? 1;
    const key = version === 1 ? effect.op : effect.op + "@" + version;
    const handler = registry.get(key);
    const sequence =
      terminal &&
      plan.change?.mode === "remove" &&
      (effect.op === "force" || effect.op === "add");
    if (!handler || (terminal && !sequence))
      throw Error("Unsupported or unreachable operation " + key);
    const instruction = handler(effect.value);
    if (sequence && plan.change) {
      plan.change = { ...plan.change, mode: "replace", sequential: true };
    }
    switch (instruction.kind) {
      case "protect":
        (plan.protectedGroups ??= []).push(instruction.group);
        break;
      case "rarity":
        if (
          plan.to !== from ||
          (from === "Rare" && instruction.to === "Magic") ||
          from === instruction.to
        )
          throw Error("Invalid rarity transition");
        plan.to = instruction.to;
        break;
      case "ceiling":
        if (plan.ceiling !== undefined) throw Error("Duplicate ceiling");
        plan.ceiling = instruction.max;
        break;
      case "side":
        if (plan.side) throw Error("Duplicate side restriction");
        plan.side = instruction.side;
        break;
      case "place":
        if (plan.to === "Normal" || plan.side) throw Error("Invalid placement");
        plan.container = instruction.container;
        terminal = true;
        break;
      case "force":
        if (plan.to === "Normal") throw Error("Cannot force a Normal roll");
        plan.force = instruction.group;
        terminal = true;
        break;
      case "change":
        if (
          plan.to !== from ||
          from === "Normal" ||
          (plan.side && ["reroll", "catalyst"].includes(instruction.mode))
        )
          throw Error("Invalid destructive combination");
        plan.change = { mode: instruction.mode, target: instruction.target };
        terminal = true;
        break;
      case "add":
        if (plan.to === "Normal")
          throw Error("Cannot add a modifier to Normal equipment");
        plan.floor = instruction.floor;
        terminal = true;
        break;
      case "rescan":
        if (plan.side || plan.to !== from)
          throw Error("Cannot predict an unverified outcome");
        plan.rescan = instruction.reason;
        terminal = true;
        break;
    }
  }
  if (!terminal) throw Error("Missing action outcome");
  if (
    plan.ceiling !== undefined &&
    (plan.rescan || plan.change || plan.floor > plan.ceiling)
  )
    throw Error("Incompatible level ceiling");
  if (plan.protectedGroups && (!plan.change || plan.change.mode === "catalyst"))
    throw Error("Unsupported protection");
  if (
    d.sequence &&
    (plan.rescan ||
      plan.force ||
      plan.side ||
      plan.container ||
      plan.floor ||
      plan.ceiling ||
      plan.protectedGroups ||
      (plan.change &&
        (plan.change.mode !== "replace" || plan.change.sequential)) ||
      !["omen@1", "removal@1"].includes(d.sequence.contract))
  )
    throw Error("Unsupported roll sequence");
  return plan;
}
export function rollExample(range: readonly number[], edge: "low" | "high") {
  return (edge === "low" ? Math.min : Math.max)(...range);
}
export function canChange(
  group: string,
  protectedGroups: readonly string[] = [],
) {
  return !protectedGroups.includes(group);
}
export function tierLimit(
  plan: Pick<Program, "ceiling" | "floor">,
  level: number,
  itemLevel: number,
) {
  if (plan.ceiling !== undefined && level > plan.ceiling)
    return "Above modifier level ceiling";
  if (level > itemLevel) return "Above item level";
  return level < plan.floor ? "Below verified floor" : "";
}
export function actionKey(id: string, variant: Variant = "Base") {
  const key = id.startsWith("action:") ? id : "action:" + id;
  return variant === "Base" || key.endsWith(":" + variant)
    ? key
    : key + ":" + variant;
}
import content from "./bundledCrafting.json" with { type: "json" };
export const defaults: Definition[] = content.actions.map(
  ({ sequence, ...row }) => {
    if (!sequence) return row;
    const { contract } = sequence;
    if (contract !== "omen@1" && contract !== "removal@1")
      throw Error("Unsupported sequence contract");
    return { ...row, sequence: { ...sequence, contract } };
  },
);
export const defaultPrograms = defaults.map((row) =>
  compileAction(row, (id) => id),
);
export function selectionId(program: Program) {
  return defaults.some((row) => row.id === program.id)
    ? program.id.slice(7)
    : program.id;
}
export function cost(names: string[], prices: Record<string, number | null>) {
  let total = 0;
  for (const name of names) {
    const n = prices[name];
    if (!n || n < 0 || !Number.isFinite(n)) return null;
    total += n;
  }
  return Number.isFinite(total) ? total : null;
}
