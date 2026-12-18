import type { MarketQuote } from "./consensus";
import type { Equipment } from "./crafting";
import { actionPool, scopeBlock, type View } from "./actionPools";
import { preview } from "./preview";
import { essences, catalysts, resourceId, sides, direction } from "./resources";
import type { Tier } from "./pools";
export type Prices = {
  costs: Record<string, number | null>;
  quotes: Pick<MarketQuote, "id" | "confidence" | "price">[];
  staleCosts: string[];
  stale: boolean;
};
export function quote(names: string[], prices: Prices) {
  const inputs = names.map((name) => {
    const id = resourceId(name);
    if (!id) throw Error("Missing exchange ID for " + name);
    const q = prices.quotes.find((x) => x.id === id);
    const price =
      prices.costs[name] ??
      (q && ["Supported", "Single route", "Reference"].includes(q.confidence)
        ? q.price
        : null);
    return {
      id,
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
    cost,
    stale: prices.stale || names.some((n) => prices.staleCosts.includes(n)),
  };
}
type Option = ReturnType<typeof quote> & {
  name: string;
  effect: string;
  detail: string;
  kind: "Guaranteed" | "Random" | "Removal" | "Quality" | "Check";
};
export type Advice = { rows: Option[]; limits: string[]; preview: boolean };
const groups: Record<string, string[]> = {
  "the Body": ["IncreasedLife"],
  "the Mind": ["IncreasedMana"],
  Insulation: ["FireResistance"],
  Thawing: ["ColdResistance"],
  Grounding: ["LightningResistance"],
  Ruin: ["ChaosResistance"],
  Abrasion: ["LocalPhysicalDamage"],
  Flames: ["LocalFireDamage"],
  Ice: ["LocalColdDamage"],
  Electricity: ["LocalLightningDamage"],
  Command: ["AlliesInPresenceAllDamage"],
  Battle: ["LocalAccuracyRating", "IncreasedAccuracy"],
  Haste: ["LocalIncreasedAttackSpeed"],
  Alacrity: ["IncreasedCastSpeed"],
  Seeking: ["LocalCriticalStrikeChance", "SpellCriticalStrikeChance"],
  Opulence: ["ItemFoundRarityIncrease"],
  Sorcery: [
    "WandMoreSpellDamage",
    "StaffMoreSpellDamage",
    "FocusMoreSpellDamage",
  ],
  "the Infinite": ["Strength", "Dexterity", "Intelligence"],
  Enhancement: [
    "LocalPhysicalDamageReductionRatingPercent",
    "LocalEvasionRatingIncreasePercent",
    "LocalEnergyShieldPercent",
    "LocalArmourAndEvasion",
    "LocalArmourAndEnergyShield",
    "LocalEvasionAndEnergyShield",
  ],
};
export function techniques(
  item: Equipment,
  view: View,
  prices: Prices,
): Advice {
  const rows: Option[] = [],
    limits: string[] = [];
  const report = { rows, limits, preview: !!view.preview };
  const { input } = view;
  const block = scopeBlock(view);
  if (block || !input) {
    if (
      input?.restriction === "Desecrated" &&
      !scopeBlock({ ...view, input: { ...input, restriction: "" } }) &&
      input.installed.length > 1
    ) {
      const marked = item.mods.filter((m) =>
        m.evidence?.startsWith("{ Desecrated "),
      );
      const loss = marked.map((m) => m.text);
      if (new Set(marked.map((m) => m.instance)).size === 1)
        rows.push({
          ...quote(["Orb of Annulment", "Omen of Light"], prices),
          kind: "Removal",
          name: "Orb of Annulment + Omen of Light",
          effect: "Remove only a desecrated modifier",
          detail:
            "At risk · " +
            loss.join(" / ") +
            ". Other interactions unverified.",
        });
    }
    limits.push(block || "Modifier evidence incomplete.");
    return report;
  }
  const { installed, category, rarity } = input;
  if (
    ["Life Flasks", "Mana Flasks", "Charms", "Waystones"].includes(category)
  ) {
    limits.push("Special item rules not verified.");
    return report;
  }
  const add = (
    kind: Option["kind"],
    names: string[],
    effect: string,
    detail: string,
  ) =>
    rows.push({
      ...quote(names, prices),
      kind,
      name: names.join(" + "),
      effect,
      detail,
    });
  const max = category === "Jewels" ? 2 : 3;
  const open = {
    Prefix: max - input.occupied.Prefix,
    Suffix: max - input.occupied.Suffix,
  };
  const statsOf = (tiers: Tier[]) =>
    [...new Set(tiers.map((t) => t.group))]
      .slice(0, 4)
      .map((g) => g.replace(/([a-z])([A-Z])/g, "$1 $2"))
      .join(", ");
  const risk = (list: Tier[]) =>
    "At risk · " + list.map((t) => t.name).join(", ");
  const remain = (side: Tier["side"]) => {
    const counts = { ...open };
    counts[side]--;
    return counts.Prefix + " prefix / " + counts.Suffix + " suffix slots left";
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
  const eligible = essences.filter(
    (e) =>
      e.classes.includes(category) &&
      (e.rare ? rarity === "Rare" : rarity === "Magic"),
  );
  for (const e of eligible) {
    const family = e.name.split("Essence of ")[1]!;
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
    const uncertain = family === "the Infinite" || family === "Enhancement";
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
  if (jewellery)
    for (const c of catalysts) {
      if (c.refined !== (category === "Jewels")) continue;
      const hits = installed.filter((t) => t.tags.includes(c.tag));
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
  if (rarity === "Normal") {
    const alchemy = preview(view, "alchemy").choices;
    const unique = (side: Tier["side"]) =>
      new Set(alchemy.filter((t) => t.side === side).map((t) => t.group)).size;
    if (Math.min(max, unique("Prefix")) + Math.min(max, unique("Suffix")) >= 4)
      add(
        "Random",
        ["Orb of Alchemy"],
        "Rare · four random affixes",
        "Split unverified. Check base value before committing.",
      );
    const pool = actionPool(view, "transmute");
    if (pool.rows.length)
      add(
        "Random",
        ["Orb of Transmutation"],
        "Magic · one random affix",
        "Keep the base and check the first roll before spending more.",
      );
    if (category !== "Jewels") {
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
  if (rarity === "Normal" || rarity === "Magic") {
    const opening = rarity === "Normal" ? "transmute" : "augment";
    if (actionPool(view, opening, "Perfect").rows.length)
      add(
        "Random",
        [
          opening === "transmute"
            ? "Perfect Orb of Transmutation"
            : "Perfect Orb of Augmentation",
        ],
        "One random affix · modifier level 70 floor",
        "Whole-type exceptions can roll below the floor. Check the result before continuing.",
      );
  }
  const magic = rarity === "Magic";
  if (magic || rarity === "Rare") {
    const currency = magic ? "Regal Orb" : "Exalted Orb";
    const suffix = magic ? "Coronation" : "Exaltation";
    const pool = actionPool(view, magic ? "regal" : "exalt");
    const choices = pool.rows.filter((t) =>
      t.adds.every((tag) => input.tags.includes(tag)),
    );
    if (magic && actionPool(view, "augment").rows.length)
      add(
        "Random",
        ["Orb of Augmentation"],
        "Fill the open Magic affix",
        "Keep existing rolls. Rescan before upgrading.",
      );
    if (choices.length) {
      add(
        "Random",
        [currency],
        (magic ? "Rare · " : "") + "one random affix",
        "Keep existing rolls. Stop and rescan before adding another.",
      );
      // Recompute the second draw with the first group occupied, including side capacity.
      if (!magic) {
        const perfect = actionPool(view, "exalt", "Perfect");
        for (const side of sides) {
          const possible = perfect.rows.filter(
            (t) =>
              t.side === side &&
              t.adds.every((tag) => input.tags.includes(tag)),
          );
          if (
            open[side] >= 2 &&
            new Set(possible.map((t) => t.group)).size >= 2
          )
            add(
              "Random",
              [
                "Perfect Exalted Orb",
                "Omen of " + direction(side) + " Exaltation",
                "Omen of Greater Exaltation",
              ],
              "Two random " + side.toLowerCase() + "es · level 50 floor",
              "Keep existing rolls. Whole-type exceptions can roll below the floor.",
            );
        }
      }
      const pairs =
        !magic && open.Prefix + open.Suffix >= 2
          ? choices.filter((first) =>
              choices.some(
                (second) =>
                  second.group !== first.group &&
                  (first.side !== second.side || open[first.side] >= 2),
              ),
            )
          : [];
      if (pairs.length)
        add(
          "Random",
          [currency, "Omen of Greater Exaltation"],
          "Two random affixes",
          "Keep existing rolls. Each addition uses an open slot and blocks its group.",
        );
      for (const side of sides) {
        const filtered = choices.filter((t) => t.side === side);
        if (!filtered.length) continue;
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
        if (pairs.length && open[side] >= 2 && stats.length >= 2)
          add(
            "Random",
            [currency, omen, "Omen of Greater Exaltation"],
            "Two random " + side.toLowerCase() + "es",
            "Requires two distinct groups. Keeps existing rolls.",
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
    if (installed.length > 1) {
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
          selected.length === installed.filter((t) => t.side === side).length
        ) {
          const omen = "Omen of " + direction(side) + " Annulment";
          add(
            "Removal",
            ["Orb of Annulment", omen],
            "Remove one " + side.toLowerCase(),
            risk(selected),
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
            );
        }
        const replace = replaceable.filter((t) => t.side === side);
        if (
          !magic &&
          replace.length &&
          replace.length === installed.filter((t) => t.side === side).length
        )
          add(
            "Removal",
            ["Chaos Orb", "Omen of " + direction(side) + " Erasure"],
            "Replace one " + side.toLowerCase(),
            risk(replace) + ". New side unrestricted within open slots.",
          );
      }
      const low = installed.filter(
        (t) => t.level === Math.min(...installed.map((x) => x.level)),
      );
      if (!magic && low.every((t) => replaceable.includes(t)))
        add(
          "Removal",
          ["Chaos Orb", "Omen of Whittling"],
          "Replace lowest modifier level · " + low[0]!.level,
          risk(low) + ". Replacement is random.",
        );
    }
  }
  if (!rows.length && !limits.length)
    limits.push("No verified technique for this scan.");
  return report;
}
