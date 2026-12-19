import { exchangeAmount } from "./conversion";
import { PriceDisplay } from "./priceDisplay";
import type { Tier } from "./pools";
import { bloodvials, bones, direction, sides } from "./resources";
import type { Advice, quote } from "./techniques";

type Offer = Advice["rows"][number];
type Estimate = (names: string[]) => ReturnType<typeof quote>;

export function bloodOptions(
  category: string,
  level: number,
  targets: string[],
  estimate: Estimate,
): Offer[] {
  if (level < 65 || !targets.length) return [];
  return bloodvials
    .filter((v) => v.classes.split("|").includes(category))
    .map((v) => ({
      ...estimate([v.name]),
      name: v.name,
      caution:
        "Sacrifice one ordinary suffix. Confirm eligibility at the bench.",
      kind: "Removal",
      effect:
        (category === "Boots"
          ? "Possible chill immunity or freeze prevention"
          : v.goal) + " · permanent random suffix",
      detail:
        "Choose ONE ordinary suffix to lose · " +
        targets.join(" / ") +
        ". Confirm the target in game. Only one Bloodmark. Place all marks before reforging. The result is fractured even on a miss.",
    }));
}

export function boneOptions(
  category: string,
  open: Record<Tier["side"], number>,
  installed: Tier[],
  estimate: Estimate,
  format: (q: ReturnType<typeof quote>) => string,
  echoAvailable = true,
): Offer[] {
  const bone = bones.find((b) => b.classes.split("|").includes(category));
  if (!bone) return [];
  const available = sides.filter((side) => open[side] > 0);
  const full = !available.length;
  const echo = echoAvailable && estimate(["Omen of Abyssal Echoes"]);
  const reveal = !echo
    ? "Choose at the Well of Souls and rescan."
    : "At the Well of Souls choose one of three. Optional Abyssal Echoes before revealing allows one reroll (extra " +
      format(echo) +
      "). Rescan after choosing.";
  const options: string[][] = [[bone.name]];
  if (available.length === 2)
    for (const side of available)
      options.push([bone.name, "Omen of " + direction(side) + " Necromancy"]);
  return options.map((names, index) => ({
    ...estimate(names),
    name: names.join(" + "),
    kind: full ? "Removal" : "Random",
    effect: full
      ? "Full gear · lose a random modifier before desecrating"
      : names.length === 2
        ? "Reserve a " + available[index - 1]!.toLowerCase()
        : available.length === 1
          ? "Only a " + available[0]!.toLowerCase() + " is open · skip the omen"
          : "Reserve a random open side",
    detail:
      (full
        ? "Stop if any roll must survive. At risk · " +
          installed.map((t) => t.name).join(", ") +
          ". "
        : "Existing rolls stay. ") + reveal,
  }));
}

export function compareDouble(row: Offer) {
  const [orb, omen] = row.inputs;
  if (!orb || !omen || row.inputs.length !== 2) return;
  row.detail += " Two separate uses let you stop after the first roll.";
  if (orb.price === null || omen.price === null) return;
  const twice = exchangeAmount(2, orb.price);
  if (twice === null) return;
  const delta = orb.price - omen.price;
  const amount = Math.abs(delta);
  const display = new PriceDisplay(row.display);
  row.detail +=
    " " +
    (row.warning || row.stale ? "Estimate · " : "") +
    "Two separately · " +
    display.format(twice) +
    " · " +
    (!amount
      ? "same rounded price"
      : (delta > 0 ? "bundle costs " : "separate rolls cost ") +
        display.format(amount) +
        " less") +
    ".";
}

export function targetedChaos(
  installed: Tier[],
  replaceable: Tier[],
  estimate: Estimate,
  report: Advice,
  label: (tier: Tier) => string,
) {
  const lowest = (list: Tier[]) =>
    list.filter((t) => t.level === Math.min(...list.map((x) => x.level)));
  const all = lowest(installed);
  for (const side of sides) {
    const group = installed.filter((t) => t.side === side);
    if (group.length < 2) continue;
    const low = lowest(group);
    if (low.length !== 1) {
      report.limits.push(
        side +
          " Whittling tie at modifier level " +
          low[0]!.level +
          " · " +
          low.map(label).join(", ") +
          ". No isolated target.",
      );
      continue;
    }
    const target = low[0]!;
    if (
      !replaceable.includes(target) ||
      (all.length === 1 && all[0] === target)
    )
      continue;
    const names = [
      "Chaos Orb",
      "Omen of " + direction(side) + " Erasure",
      "Omen of Whittling",
    ];
    report.rows.push({
      ...estimate(names),
      name: names.join(" + "),
      kind: "Removal",
      risk: [installed.indexOf(target)],
      effect:
        "Check lowest " +
        side.toLowerCase() +
        " · modifier level " +
        target.level,
      detail:
        "Manual check · " +
        label(target) +
        ". Activate both omens and hover Chaos. Proceed only if this exact modifier alone is highlighted. The replacement is random and may repeat.",
    });
  }
}
