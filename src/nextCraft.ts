import { alternativeReason } from "./craftTargets";
import type { View } from "./actionPools";
import { availableRecipes, matchRecipes } from "./recipes";
import { price, type Advice } from "./techniques";
import { PriceDisplay } from "./priceDisplay";
export type Context = {
  routePin?: string | null;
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
  const library = availableRecipes(view.unavailable, view.recipes);
  const rolls =
    input?.installed.map((t, i) => {
      const text = input.original[i] ?? t.name;
      const reason = released[i]
        ? "Expendable by choice"
        : c.signals.includes(normalized(text))
          ? "Valuable candidate · same roll in a reviewed ask"
          : t.group === "MovementVelocity" &&
              library.some(
                (r) =>
                  !r.reason &&
                  r.category === input.category &&
                  r.speed &&
                  (input.rolled[i]?.[0] ?? 0) >= r.speed,
              )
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
        const chosen = permanent && recipe.mark !== "upgrade";
        const targets = all.filter(
          (i) =>
            !input?.grades?.[i]?.marked &&
            (recipe.mark !== "suffix" ||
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
        const hybrid = alternativeReason(row.inputs, advice.alternatives);
        const preference = view.goals?.preferred.find((p) =>
          p.id
            ? p.id === row.actionId
            : row.inputs.length === 1 && row.inputs[0]?.name === p.inputs[0],
        );
        const reason =
          view.goals?.personal && !preference
            ? "Outside personal target"
            : hybrid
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
                : (recipe.priority ??
                  (recipe.category || recipe.base || recipe.required
                    ? 0
                    : row.inputs.length > 1
                      ? 5
                      : 2));
        const key = JSON.stringify([
          recipe.id,
          recipe.revision,
          m.step,
          row.actionId,
          ...row.inputs.map((i) => i.id),
        ]);
        return {
          key,
          recipe,
          row,
          warning,
          reason,
          priority,
          preference: preference?.weight ?? 0,
        };
      });
    })
    .filter((o) => !c.routePin || o.key === c.routePin)
    .sort(
      (a, b) =>
        Number(!!a.reason) - Number(!!b.reason) ||
        Number(a.row.stale || !!a.row.warning) -
          Number(b.row.stale || !!b.row.warning) ||
        b.preference - a.preference ||
        a.priority - b.priority ||
        (a.row.cost ?? Infinity) - (b.row.cost ?? Infinity),
    )
    .filter(
      (o) =>
        !seen.has(
          JSON.stringify([o.row.actionId, ...o.row.inputs.map((i) => i.id)]),
        ) &&
        seen.add(
          JSON.stringify([o.row.actionId, ...o.row.inputs.map((i) => i.id)]),
        ),
    );
  const money = new PriceDisplay(advice.rows[0]?.display);
  const stop =
    view.goals?.reason ||
    c.block ||
    (c.routePin && view.preview
      ? "Confirm the league and patch before using this route."
      : "") ||
    (c.routePin && !options.length
      ? "Pinned route unavailable. Unpin to compare alternatives."
      : "") ||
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
  const option = eligible
    .filter((o) => o.recipe.quick)
    .sort((a, b) => a.recipe.quick! - b.recipe.quick!)[0];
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
