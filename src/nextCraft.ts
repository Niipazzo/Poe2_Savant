import { alternativeReason } from "./craftTargets";
import type { View } from "./actionPools";
import { library, matchRecipes } from "./recipes";
import { price, type Advice } from "./techniques";
import { PriceDisplay } from "./priceDisplay";
export type Context = {
  comparison?: import("./comparables").Comparison | undefined;
  saleUncertain?: boolean;
  scanId: number;
  budget: number | null;
  trade: number;
  sale: number | null;
  signals: string[];
  block: string;
};
export function normalized(line: string) {
  return line
    .replace(/\([\d.-]+\)/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
export function rankNext(
  view: View,
  advice: Advice,
  c: Context,
  released: boolean[] = [],
) {
  const input = view.input;
  const rolls =
    input?.installed.map((t, i) => {
      const text = input.original[i] ?? t.name;
      const reason = released[i]
        ? "Expendable by choice"
        : c.signals.includes(normalized(text))
          ? "Valuable candidate · same roll in a reviewed ask"
          : input.category === "Boots" &&
              t.group === "MovementVelocity" &&
              (input.rolled[i]?.[0] ?? 0) >= 25
            ? "Valuable · speed target"
            : input.grades?.[i]?.tier === 1
              ? "Valuable candidate · top tier"
              : "Uncertain · resale impact unknown";
      return { text, reason };
    }) ?? [];
  const all = rolls.map((_, i) => i);
  const seen = new Set<string>();
  const options = matchRecipes(view, advice)
    .flatMap((m) => {
      const recipe = library.find((r) => r.id === m.id)!;
      return m.options.map((row) => {
        const permanent = recipe.guard === "mark";
        const chosen = permanent && m.id !== "R-UPGRADE-FORGEMARK-LEVELING";
        const targets = all.filter(
          (i) =>
            !input?.grades?.[i]?.marked &&
            (m.id !== "R-BLOODMARK-EXCLUSIVE" ||
              input?.installed[i]?.side === "Suffix"),
        );
        const risk = chosen
          ? targets
          : row.kind === "Removal"
            ? (row.risk ?? all)
            : [];
        const blocked = chosen
          ? !targets.some((i) => released[i])
          : risk.some((i) => !released[i]);
        const warning = permanent
          ? "Permanent · no future reforging. " +
            (chosen
              ? "Only replace " +
                (rolls[targets.find((i) => released[i]) ?? -1]?.text ??
                  "an expendable roll")
              : "Check the tier before locking.")
          : risk.length
            ? "May lose " +
              risk
                .map((i) => rolls[i]?.text ?? "an unidentified roll")
                .join(", ")
            : row.kind === "Quality"
              ? "Replaces other quality."
              : row.caution;
        const hybrid = alternativeReason(row.name, advice.alternatives);
        const reason = hybrid
          ? hybrid
          : blocked
            ? "Protected rolls at risk"
            : row.cost === null
              ? price(row)
              : c.budget === null
                ? "Unknown remaining budget"
                : row.cost > c.budget
                  ? "Over budget"
                  : "";
        const priority = hybrid
          ? 10
          : permanent
            ? 9
            : risk.length
              ? 8
              : row.kind === "Quality"
                ? 7
                : recipe.category || recipe.base || recipe.required
                  ? 0
                  : m.id === "R-OPEN-ALCH-JUNK-BASE"
                    ? 6
                    : m.id === "R-ESSENCE-MAGIC-TO-RARE"
                      ? 4
                      : row.inputs.length > 1
                        ? 5
                        : 2;
        return { recipe, row, warning, reason, priority };
      });
    })
    .sort(
      (a, b) =>
        Number(!!a.reason) - Number(!!b.reason) ||
        Number(a.row.stale || !!a.row.warning) -
          Number(b.row.stale || !!b.row.warning) ||
        a.priority - b.priority ||
        (a.row.cost ?? Infinity) - (b.row.cost ?? Infinity),
    )
    .filter((o) => !seen.has(o.row.name) && seen.add(o.row.name));
  const money = new PriceDisplay(advice.rows[0]?.display);
  const stop =
    c.block ||
    (c.saleUncertain ? "Recheck the Divine exchange rate." : "") ||
    (c.sale !== null && c.sale >= c.trade
      ? "sell-now estimate " +
        money.format(c.sale) +
        " meets your trade minimum."
      : !options.length
        ? advice.limits[0] ||
          (!input && view.reason) ||
          "No verified recipe for these rolls."
        : options.every((o) => o.reason)
          ? options.find((o) => o.reason === "Over budget")?.reason ||
            options[0]!.reason
          : "");
  return { rolls, options, stop, first: stop ? undefined : options[0] };
}

export function quickCheck(
  item: import("./crafting").Equipment,
  view: View | undefined,
  a: import("./evaluation").Assessment,
) {
  const c = a.next;
  if (
    item.rarity !== "Magic" ||
    a.decision.verdict !== "Manual Review" ||
    item.restrictions.length ||
    !c ||
    c.block ||
    c.saleUncertain ||
    c.budget === null
  )
    return;
  const rolls = [
    ...new Map(
      item.mods
        .filter((m) => m.type === "Prefix" || m.type === "Suffix")
        .map((m) => [m.instance, m]),
    ).values(),
  ];
  if (rolls.length !== 2) return;
  if (c.sale === null) {
    if (!rolls.every((m) => m.tier === 1 || m.tier === 2)) return;
    return (
      "Price check first · " +
      rolls
        .sort((x, y) => x.tier! - y.tier!)
        .map((m) => "T" + m.tier + " " + m.text.replace(/\([\d.-]+\)/g, ""))
        .join(" · ")
    );
  }
  const advice = a.advice;
  if (
    !view?.input ||
    view.preview ||
    !advice ||
    advice.preview ||
    c.sale >= c.trade
  )
    return;
  const { options, stop } = rankNext(view, advice, c);
  if (stop) return;
  const eligible = options.filter(
    (o) => !o.reason && !o.row.stale && !o.row.warning && o.row.cost !== null,
  );
  const essence = eligible.find(
    (o) => o.row.kind === "Guaranteed" && o.row.name.includes("Essence of "),
  );
  const regal = eligible.find((o) => o.row.name === "Regal Orb");
  const option = essence ?? regal;
  if (!option) return;
  const money = new PriceDisplay(a.display);
  return (
    "Compare " +
    option.row.name +
    " (" +
    price(option.row) +
    ") · resale threshold " +
    money.format(Math.max(c.trade, c.sale + option.row.cost!)) +
    " · profit unverified"
  );
}
