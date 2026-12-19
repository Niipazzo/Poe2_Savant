import { supportsTechniques } from "./identities";
import { capacity, excluded, displayCurrency } from "./identities";
import { modifierLabel } from "./modifierLabel";
import { alternativesFor, alternativeReason } from "./craftTargets";
import { PriceDisplay, type DisplayRates } from "./priceDisplay";
import {
  bloodOptions,
  boneOptions,
  compareDouble,
  targetedChaos,
} from "./advancedCrafts";
import type { MarketQuote } from "./consensus";
import type { Equipment } from "./crafting";
import {
  changeTargets,
  legalPrograms,
  actionPool,
  scopeBlock,
  type View,
} from "./actionPools";
import { preview } from "./preview";
import {
  marks,
  bones,
  essences,
  catalysts,
  resourceId,
  sides,
  direction,
} from "./resources";
import type { Tier } from "./pools";
export type Prices = {
  conversions?: Record<string, import("./currencyService").Conversion>;
  display?: DisplayRates;
  costs: Record<string, number | null>;
  quotes: Pick<MarketQuote, "id" | "confidence" | "price">[];
  staleCosts: string[];
  stale: boolean;
};
export function quote(
  names: string[],
  prices: Prices,
  declared?: readonly string[],
) {
  const inputs = names.map((name, index) => {
    const id = declared?.[index] ?? resourceId(name);
    if (!id) throw Error("Missing exchange ID for " + name);
    const q = prices.quotes.find((x) => x.id === id);
    const evidence = prices.conversions?.[name];
    const price =
      evidence &&
      (!evidence.trusted ||
        (evidence.liquidity !== null &&
          names.filter((n) => n === name).length > evidence.liquidity))
        ? null
        : (prices.costs[name] ?? q?.price ?? null);
    const confidence = prices.costs[name] == null ? q?.confidence : undefined;
    return {
      id,
      confidence,
      name,
      price:
        price !== null && price > 0 && Number.isFinite(price) ? price : null,
    };
  });
  const cost = inputs.reduce<number | null>(
    (n, x) => (n === null || x.price === null ? null : n + x.price),
    0,
  );
  return {
    inputs,
    display: prices.display,
    warning: inputs.some((i) => i.confidence === "Conflict")
      ? "routes disagree"
      : inputs.some((i) => i.confidence === "Thin")
        ? "thin market"
        : "",
    cost,
    stale: prices.stale || names.some((n) => prices.staleCosts.includes(n)),
  };
}
export function price(row: ReturnType<typeof quote>) {
  if (row.cost === null)
    return (
      "Missing price · " +
      row.inputs
        .filter((i) => i.price === null)
        .map((i) => i.name)
        .join(", ")
    );
  return [
    (row.warning ? "≈ " : "") + new PriceDisplay(row.display).format(row.cost),
    row.warning,
    row.stale ? "stale" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
type Option = ReturnType<typeof quote> & {
  label?: string;
  priority?: number;
  actionId?: string;
  upgrade?: boolean;
  basicAddition?: boolean;
  risk?: number[];
  caution?: string;
  name: string;
  effect: string;
  detail: string;
  kind: "Guaranteed" | "Random" | "Removal" | "Quality" | "Check";
};
export type Advice = {
  alternatives?: ReturnType<typeof alternativesFor>;
  rows: Option[];
  limits: string[];
  preview: boolean;
};
import { groups, uncertainEssence, upgrades } from "./essences";
export function techniques(
  item: Equipment,
  view: View,
  prices: Prices,
): Advice {
  const rows: Option[] = [],
    limits: string[] = [];
  const report = {
    rows,
    limits,
    alternatives: !supportsTechniques(view) ? [] : alternativesFor(item),
    preview: !!view.preview,
  };
  function eligibleReport() {
    report.rows = rows
      .filter((row) => row.inputs.every((i) => !excluded(view, i.name, i.id)))
      .map((row) => {
        const ref = view.resources?.find((r) => r.id === row.inputs[0]?.id);
        if (ref?.priority !== undefined) row.priority = ref.priority;
        const label = row.inputs
          .map((i) => displayCurrency(view, i.name))
          .join(" + ");
        return row.name === row.inputs.map((i) => i.name).join(" + ") &&
          label !== row.name
          ? { ...row, label }
          : row;
      });
    return report;
  }
  const { input } = view;
  const block = scopeBlock(view);
  if (supportsTechniques(view)) {
    const estimate = (names: string[]) => quote(names, prices);
    if (
      supportsTechniques(view, "mark@1") &&
      input?.rarity === "Rare" &&
      (!block ||
        (input.restriction === "Desecrated" &&
          !scopeBlock({ ...view, input: { ...input, restriction: "" } })))
    ) {
      const family = marks.find((m) =>
        m.classes.split("|").includes(input.category),
      );
      const ordinary = item.mods.filter((m) =>
        /^\{ (Prefix|Suffix) Modifier/.test(m.evidence ?? ""),
      );
      if (
        family &&
        ordinary.length &&
        new Set(
          item.mods
            .filter((m) => m.evidence?.startsWith("{ Desecrated "))
            .map((m) => m.instance),
        ).size <= 1 &&
        !item.mods.some((m) => /fractured/i.test(m.evidence ?? ""))
      ) {
        const suffixes = [
          ...new Map(
            ordinary
              .filter((m) => m.type === "Suffix")
              .map((m) => [
                m.instance,
                (m.evidence?.match(/"([^"]+)"/)?.[1] ?? "Suffix") +
                  " · " +
                  m.text,
              ]),
          ).values(),
        ];
        if (
          !input.restriction ||
          item.mods.some((m) => m.evidence?.startsWith("{ Desecrated "))
        )
          rows.push(
            ...bloodOptions(input.category, input.level, suffixes, estimate),
          );
        const detail =
          "Choose an expendable ordinary affix in game. Leave desecrated rolls untouched. Confirm eligibility and place all marks before reforging. Fracturing prevents another pass.";
        family.names.forEach((name, i) => {
          const floor = [0, 35, 50][i]!;
          if (input.level >= floor)
            rows.push({
              ...quote([name], prices),
              kind: "Random",
              name,
              caution: "Replace an ordinary roll only. Reforging is permanent.",
              effect:
                "Replace one roll with a random fractured modifier" +
                (floor ? " · minimum modifier level " + floor : ""),
              detail,
            });
        });
        if (input.level <= 35 && ordinary.some((m) => m.tier && m.tier > 1))
          rows.push({
            ...quote([family.upgrade], prices),
            kind: "Guaranteed",
            name: family.upgrade,
            caution:
              "Check the tier at the bench before permanently locking the roll.",
            effect: "Upgrade one eligible ordinary modifier by one tier",
            detail:
              "Confirm the next tier is available at the Reforging Bench. " +
              detail,
          });
        if (input.level > 35)
          limits.push(
            family.upgrade + " can only raise tiers on item level 35 or lower.",
          );
      }
    }
    if (block || !input) {
      if (
        supportsTechniques(view, "removal@1") &&
        input?.restriction === "Desecrated" &&
        !scopeBlock({ ...view, input: { ...input, restriction: "" } }) &&
        input.installed.length > 1
      ) {
        const marked = item.mods.filter((m) =>
          m.evidence?.startsWith("{ Desecrated "),
        );
        const loss = marked.map((m) => m.text);
        if (new Set(marked.map((m) => m.instance)).size === 1) {
          const bone =
            supportsTechniques(view, "reveal@1") &&
            bones.find(
              (b) =>
                !excluded(view, b.name) &&
                b.classes.split("|").includes(input.category),
            );
          rows.push({
            ...quote(["Orb of Annulment", "Omen of Light"], prices),
            kind: "Removal",
            risk: [input.original.indexOf(loss.join(" / "))],
            name: "Orb of Annulment + Omen of Light",
            effect: "Remove only a desecrated modifier",
            caution: "Lose " + loss.join(" / "),
            detail:
              "At risk · " +
              loss.join(" / ") +
              ". Removing it cannot restore an earlier roll." +
              (bone
                ? " If eligible after rescan, removal plus " +
                  bone.name +
                  " totals " +
                  price(
                    estimate(["Orb of Annulment", "Omen of Light", bone.name]),
                  ) +
                  "."
                : ""),
          });
        }
      }
      limits.push(block || "Modifier evidence incomplete.");
      return eligibleReport();
    }
    const { installed, category, rarity } = input;
    if (
      ["Life Flasks", "Mana Flasks", "Charms", "Waystones"].includes(category)
    ) {
      limits.push("Special item rules not verified.");
      return eligibleReport();
    }
    const add = (
      kind: Option["kind"],
      names: string[],
      effect: string,
      detail: string,
      riskRolls?: Tier[],
    ) =>
      rows.push({
        ...quote(names, prices),
        ...(riskRolls
          ? { risk: riskRolls.map((t) => installed.indexOf(t)) }
          : {}),
        kind,
        name: names.join(" + "),
        effect,
        detail,
      });
    const max = capacity(input, "Rare");
    const open = {
      Prefix: max.Prefix - input.occupied.Prefix,
      Suffix: max.Suffix - input.occupied.Suffix,
    };
    if (supportsTechniques(view, "reveal@1") && rarity === "Rare")
      rows.push(
        ...boneOptions(
          category,
          open,
          installed,
          estimate,
          price,
          !excluded(view, "Omen of Abyssal Echoes"),
        ),
      );
    const statsOf = (tiers: Tier[]) =>
      [...new Set(tiers.map((t) => t.group))]
        .slice(0, 4)
        .map(modifierLabel)
        .join(", ");
    const label = (t: Tier) =>
      [t.name, input.original[installed.indexOf(t)]]
        .filter(Boolean)
        .join(" · ");
    const risk = (list: Tier[]) => "At risk · " + list.map(label).join(" / ");
    const remain = (side: Tier["side"]) => {
      const counts = { ...open };
      counts[side]--;
      return (
        counts.Prefix + " prefix / " + counts.Suffix + " suffix slots left"
      );
    };
    // An ordinary essence reserves one side and blocks its group. Leave special
    // outcomes out of subsequent roll counts until a real rescan confirms them.
    function remainingGroups(side: Tier["side"], target: string[]) {
      const occupied = { ...input!.occupied };
      occupied[side]++;
      const next = actionPool(
        {
          ...view,
          input: { ...input!, occupied, rarity: "Rare" },
          blocked: [...view.blocked, ...target],
        },
        "exalt",
      );
      return new Set(next.rows.map((t) => t.group)).size;
    }
    const guaranteed = new Set(
      upgrades(input, view.blocked).map((e) => e.name),
    );
    const eligible = essences.filter(
      (e) =>
        !excluded(view, e.name) &&
        e.classes.includes(category) &&
        (e.rare ? rarity === "Rare" : rarity === "Magic"),
    );
    if (supportsTechniques(view, "essence@1"))
      for (const e of eligible) {
        const family = e.family;
        const target = groups[family];
        if (e.rare) {
          // Perfect essence groups are distinct from the ordinary essence of the same family.
          const loss = installed.filter(
            (t) => open[e.side] > 0 || t.side === e.side,
          );
          if (!loss.length) continue;
          add(
            "Check",
            [e.name],
            e.effect,
            "Rare · removes one random affix before adding a " +
              e.side.toLowerCase() +
              ". Check conflicts and removal rules in game. " +
              risk(loss),
          );
          for (const side of sides) {
            const candidates = loss.filter((t) => t.side === side);
            if (candidates.length)
              add(
                "Check",
                [e.name, "Omen of " + direction(side) + " Crystallisation"],
                e.effect,
                "Restricts the loss to a " +
                  side.toLowerCase() +
                  ". Confirm compatibility before spending. " +
                  risk(candidates),
              );
          }
          continue;
        }
        if (
          view.resources &&
          target &&
          !uncertainEssence(family) &&
          !guaranteed.has(e.name) &&
          !target.some((g) => view.blocked.includes(g)) &&
          open[e.side]
        )
          continue;
        if (!target || target.some((g) => view.blocked.includes(g))) {
          limits.push(
            e.name +
              " · " +
              (target ? "conflicting affix group" : "group unverified"),
          );
          continue;
        }
        if (!open[e.side]) {
          limits.push(e.name + " · " + e.side + " slots full");
          continue;
        }
        const uncertain = uncertainEssence(family);
        add(
          uncertain ? "Check" : "Guaranteed",
          [e.name],
          e.effect,
          "Magic → Rare · keeps existing rolls · adds " +
            e.side.toLowerCase() +
            " · " +
            remain(e.side) +
            (uncertain
              ? ". Check base and attribute restrictions."
              : " · " +
                remainingGroups(e.side, target) +
                " known follow-up groups"),
        );
      }
    const jewellery = ["Rings", "Amulets", "Jewels"].includes(category);
    const quality = item.properties.find((x) => /^Quality/i.test(x));
    const pct = Number(quality?.match(/([0-9]+)%/)?.[1] ?? 0);
    if (supportsTechniques(view, "quality@1") && jewellery)
      for (const c of catalysts) {
        if (c.refined !== (category === "Jewels")) continue;
        const hits = changeTargets(
          { ...input, quality: 0, category },
          { mode: "catalyst", target: c.tag },
        );
        if (!hits.length) continue;
        if (pct >= 20) {
          limits.push(
            "At standard quality cap · verify exceptions before changing type.",
          );
          break;
        }
        add(
          "Quality",
          [c.name],
          "Improve " + c.tag + " modifiers",
          hits.map((t) => t.name).join(", ") +
            " · per use. " +
            (quality ? quality + ". " : "") +
            "Switching types replaces quality. Normal cap 20%. Check rounding.",
        );
      }
    if (supportsTechniques(view, "omen@1") && rarity === "Normal") {
      const alchemy = preview(view, "alchemy").choices;
      const unique = (side: Tier["side"]) =>
        new Set(alchemy.filter((t) => t.side === side).map((t) => t.group))
          .size;
      if (
        Math.min(max.Prefix, unique("Prefix")) +
          Math.min(max.Suffix, unique("Suffix")) >=
        4
      )
        add(
          "Random",
          ["Orb of Alchemy"],
          "Rare · four random affixes",
          "Split unverified. Check base value before committing.",
        );
      if (max.Prefix === 3 && max.Suffix === 3) {
        for (const side of sides) {
          const choices = preview(view, "alchemy").choices;
          if (
            new Set(choices.filter((t) => t.side === side).map((t) => t.group))
              .size >= 3 &&
            choices.some((t) => t.side !== side)
          )
            add(
              "Random",
              ["Orb of Alchemy", "Omen of " + direction(side) + " Alchemy"],
              "Rare · maximise " + side.toLowerCase() + "es",
              "Four random modifiers. Individual stats remain unknown.",
            );
        }
      }
    }
    const magic = rarity === "Magic";
    if (magic || rarity === "Rare") {
      const currency = magic ? "Regal Orb" : "Exalted Orb";
      const suffix = magic ? "Coronation" : "Exaltation";
      const pool = actionPool(view, magic ? "regal" : "exalt");
      const choices = pool.rows.filter((t) =>
        t.adds.every((tag) => input.tags.includes(tag)),
      );
      if (supportsTechniques(view, "omen@1") && choices.length) {
        const forced = !magic && (!open.Prefix || !open.Suffix);
        if (!magic && open.Prefix + open.Suffix >= 2) {
          for (const grade of ["Base", "Greater", "Perfect"] as const) {
            const pool = actionPool(view, "exalt", grade);
            const candidates = pool.rows.filter((t) =>
              t.adds.every((tag) => input.tags.includes(tag)),
            );
            const pair = candidates.some((a) =>
              candidates.some(
                (b) =>
                  a.group !== b.group &&
                  (a.side !== b.side || open[a.side] >= 2),
              ),
            );
            if (!pair) continue;
            const orb = grade === "Base" ? currency : grade + " " + currency;
            const detail = pool.floor
              ? "Minimum modifier level " +
                pool.floor +
                " with whole-type exceptions."
              : "Each addition blocks its group.";
            add(
              "Random",
              [orb, "Omen of Greater Exaltation"],
              open.Prefix === 1 && open.Suffix === 1
                ? "One random prefix and one random suffix"
                : forced
                  ? "Two random " + (open.Prefix ? "prefixes" : "suffixes")
                  : "Two random affixes",
              detail,
            );
            compareDouble(rows[rows.length - 1]!);
            if (!forced)
              for (const side of sides) {
                if (
                  open[side] >= 2 &&
                  new Set(
                    candidates
                      .filter((t) => t.side === side)
                      .map((t) => t.group),
                  ).size >= 2
                )
                  add(
                    "Random",
                    [
                      orb,
                      "Omen of " + direction(side) + " Exaltation",
                      "Omen of Greater Exaltation",
                    ],
                    "Two random " + side.toLowerCase() + "es",
                    detail,
                  );
              }
          }
        }
        for (const side of sides) {
          const filtered = choices.filter((t) => t.side === side);
          if (forced || !filtered.length) continue;
          const omen = "Omen of " + direction(side) + " " + suffix;
          const stats = [...new Set(filtered.map((t) => t.group))];
          add(
            "Random",
            [currency, omen],
            "Add only a " + side.toLowerCase(),
            remain(side) +
              " · " +
              stats.length +
              " known groups · " +
              statsOf(filtered),
          );
        }
        if (!magic && jewellery && pct > 0)
          add(
            "Check",
            [currency, "Omen of Catalysing Exaltation"],
            "Spend all catalyst quality",
            "Confirm the quality type. Biases the addition without guaranteeing a match.",
          );
      } else limits.push(pool.reason || "No verified additions in the pool.");
      if (supportsTechniques(view, "removal@1") && installed.length > 1) {
        const loss = installed.filter(
          (_, remove) => preview(view, "annul", { remove }).used,
        );
        const replaceable = installed.filter(
          (_, remove) => preview(view, "chaos", { remove }).choices.length,
        );
        for (const side of sides) {
          const selected = loss.filter((t) => t.side === side);
          if (
            selected.length &&
            selected.length < installed.length &&
            selected.length === installed.filter((t) => t.side === side).length
          ) {
            const omen = "Omen of " + direction(side) + " Annulment";
            add(
              "Removal",
              ["Orb of Annulment", omen],
              "Remove one " + side.toLowerCase(),
              risk(selected),
              selected,
            );
            if (
              selected.length >= 2 &&
              installed.length > 2 &&
              installed.every((t) => !t.adds.length)
            )
              add(
                "Removal",
                ["Orb of Annulment", omen, "Omen of Greater Annulment"],
                "Remove two " + side.toLowerCase() + "es",
                risk(selected),
                selected,
              );
          }
          const replace = replaceable.filter((t) => t.side === side);
          if (
            !magic &&
            replace.length &&
            replace.length < installed.length &&
            replace.length === installed.filter((t) => t.side === side).length
          )
            add(
              "Removal",
              ["Chaos Orb", "Omen of " + direction(side) + " Erasure"],
              "Replace one " + side.toLowerCase(),
              risk(replace) + ". New side unrestricted within open slots.",
              replace,
            );
        }
        if (!magic)
          targetedChaos(installed, replaceable, estimate, report, label);
        const low = installed.filter(
          (t) => t.level === Math.min(...installed.map((x) => x.level)),
        );
        if (!magic && low.every((t) => replaceable.includes(t)))
          add(
            "Removal",
            ["Chaos Orb", "Omen of Whittling"],
            "Replace lowest modifier level · " + low[0]!.level,
            risk(low) +
              (low.length > 1
                ? ". Tied targets · stop if any must survive."
                : ". Confirm only this modifier is highlighted. Replacement is random."),
            low,
          );
      }
    }
  }
  if (!input || block) {
    if (block) limits.push(block);
    return eligibleReport();
  }
  const { installed } = input;
  for (const { program, pool } of legalPrograms(view)) {
    const only =
      program.side ??
      (!pool.open.Prefix ? "Suffix" : !pool.open.Suffix ? "Prefix" : undefined);
    const changed =
      program.change &&
      changeTargets(
        input,
        program.change,
        program.side,
        program.protectedGroups,
      );
    const effect = program.change
      ? program.change.sequential
        ? "Replace after removal · " + (program.force ?? "eligible modifier")
        : "Check " + program.change.mode + " · " + program.change.target
      : program.force
        ? "Guaranteed " + program.force
        : (program.rescan ??
          (only
            ? "Only a " + only.toLowerCase() + " can roll · no side omen needed"
            : program.to + " · one random affix") +
            (program.floor
              ? " · modifier level " + program.floor + " floor"
              : ""));
    rows.push({
      ...quote(
        program.inputs.map((i) => i.name),
        prices,
        view.actions ? program.inputs.map((i) => i.id) : undefined,
      ),
      actionId: program.id,
      upgrade: !program.rescan && program.from !== program.to,
      ...(changed
        ? {
            risk: changed.map((t) => installed.indexOf(t)),
            caution: "Stop and verify affected rolls before committing.",
          }
        : {}),
      basicAddition:
        !program.change &&
        !program.force &&
        !program.rescan &&
        !program.floor &&
        !program.side,
      kind: program.change
        ? program.change.mode === "catalyst"
          ? "Quality"
          : "Removal"
        : program.force
          ? "Guaranteed"
          : program.rescan
            ? "Check"
            : "Random",
      name: program.name,
      effect,
      detail: program.change
        ? "Confirm the highlighted targets. Stop and rescan after use."
        : (program.rescan ??
          (program.floor
            ? "Whole-type exceptions can roll below the floor. Check the result before continuing."
            : "Keep existing rolls. Stop and rescan before adding another.")),
    });
  }
  if (!rows.length && !limits.length)
    limits.push("No verified technique for this scan.");
  return eligibleReport();
}

export function highlights(rows: Option[], rules?: Advice["alternatives"]) {
  if (rules) rows = rows.filter((x) => !alternativeReason(x.inputs, rules));
  rows = rows.slice().sort(
    (a, b) =>
      (a.priority ?? 0) - (b.priority ?? 0) ||
      a.inputs
        .map((i) => i.id)
        .join()
        .localeCompare(b.inputs.map((i) => i.id).join()),
  );
  const picks: Option[] = [];
  function pick(test: (x: Option) => boolean) {
    const entry = rows.find((x) => test(x) && !picks.includes(x));
    if (entry) picks.push(entry);
  }
  pick((x) => x.kind === "Guaranteed");
  pick((x) => x.kind === "Quality");
  pick((x) => !!x.basicAddition);
  pick((x) => x.kind === "Removal" && !x.risk?.length);
  for (const row of rows)
    if (picks.length < 3 && !picks.includes(row) && row.kind !== "Check")
      picks.push(row);
  return picks;
}

export function randomUpgrade(picks: Option[]) {
  return picks.find((x) => x.upgrade);
}
