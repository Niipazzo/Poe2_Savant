import { capacity } from "./identities";
import { release, scopeError } from "./gameContext";
import type { Advice } from "./techniques";
import type { View } from "./actionPools";
import { exchangeLeague } from "./prices";
import {
  marks,
  bloodvials,
  bones,
  resourceId,
  direction,
  sides,
  essences,
  catalysts,
} from "./resources";
import { notes, early } from "./recipeNotes";

type Step = {
  ids?: string[][];
  actionIds?: (string | null)[];
  blocked?: string;
  rarity: string;
  count?: number;
  instruction: string;
  // Alternatives, each a complete set of consumed inputs.
  choices: string[][];
};
type Recipe = {
  version?: number;
  priority?: number;
  quick?: number;
  slots?: "open" | "full";
  mark?: "upgrade" | "suffix";
  double?: boolean;
  tie?: boolean;
  parallel?: boolean;
  stopAt?: string[];
  recovery?: string;
  id: string;
  title: string;
  goal: string;
  source: string;
  reason?: string;
  base?: string;
  required?: string;
  category?: string;
  minimum?: number;
  speed?: number;
  resistance?: boolean;
  guard?: "isolated" | "lowest" | "desecrated" | "mark";
  stop?: string;
  steps: Step[];
};
const db = "https://poe2db.tw/us/";
const omen = db + "Omen",
  currency = db + "Stackable_Currency",
  essence = db + "Essence";
const one = (...names: string[]) => names.map((name) => [name]);
const sideChoices = (orb: string, action: string) =>
  sides.map((side) => [orb, "Omen of " + direction(side) + " " + action]);
const isolatedSides = new Map(
  sides.flatMap((side) =>
    ["Annulment", "Erasure"].map(
      (effect) =>
        [
          resourceId("Omen of " + direction(side) + " " + effect),
          side,
        ] as const,
    ),
  ),
);
const trans: Step = {
  rarity: "Normal",
  instruction:
    "Use Transmutation once. Keep the base only if you want the first roll.",
  choices: one("Orb of Transmutation"),
};
const aug: Step = {
  rarity: "Magic",
  count: 1,
  instruction:
    "If the first roll is worth keeping, fill the other side with Augmentation.",
  choices: one("Orb of Augmentation"),
};
const magic = (instruction: string, choices: string[][]): Step => ({
  rarity: "Magic",
  instruction,
  choices,
});
const rare = (instruction: string, choices: string[][]): Step => ({
  rarity: "Rare",
  instruction,
  choices,
});
const ordinary = [
  ...new Set(essences.filter((x) => !x.rare).map((x) => x.name)),
];
const life = one("Essence of the Body", "Greater Essence of the Body");
const active: Recipe[] = [
  {
    id: "S-BOOTS-LIFE",
    quick: 1,
    title: "Keep movement speed and add Life",
    category: "Boots",
    speed: 25,
    goal: "Keep 25%+ movement speed. Add at least 80 maximum Life.",
    source: db + "Essence_of_the_Body",
    steps: [
      magic(
        "Choose Body for 80–99 Life or Greater Body for 100–119. Both keep your current rolls.",
        life,
      ),
    ],
    stop: "Stop at Rare. Check the actual Life roll and remaining slots before spending again.",
  },
  {
    id: "R-BOOTS-MS-RES",
    title: "Build a second resistance on fast boots",
    category: "Boots",
    minimum: 82,
    speed: 30,
    resistance: true,
    goal: "Keep 30%+ movement speed and one elemental resistance. Add a different resistance of at least 31%.",
    source: essence,
    steps: [
      magic(
        "Pick one missing element. Use its Greater essence to upgrade without losing speed.",
        one(
          ...["Insulation", "Thawing", "Grounding"].map(
            (x) => "Greater Essence of " + x,
          ),
        ),
      ),
    ],
    stop: "Check the new resistance. Reassess Life and defence prefixes on the Rare scan. Socket and finishing steps are unverified.",
  },
  {
    id: "S-RING-LIFE",
    quick: 1,
    title: "Keep a resistance ring and add Life",
    category: "Rings",
    resistance: true,
    goal: "Retain an explicit elemental resistance and add 80–99 maximum Life.",
    source: db + "Essence_of_the_Body",
    steps: [
      magic(
        "Use regular Body. Greater Body does not apply to rings.",
        one("Essence of the Body"),
      ),
    ],
    stop: "Stop at Rare. Verify Life and the preserved resistance before considering catalyst quality.",
  },
  {
    id: "S-CASTER",
    required: "IncreasedCastSpeed",
    title: "Keep cast speed and add spell damage",
    goal: "Preserve a cast speed suffix on caster gear and gain a spell damage prefix.",
    source: db + "Essence_of_Sorcery",
    steps: [
      magic(
        "Compare the supported Sorcery tiers. Pick one only if the shown damage range is useful.",
        one("Essence of Sorcery", "Greater Essence of Sorcery"),
      ),
    ],
    stop: "Stop after one upgrade. Check the spell damage roll and retained cast speed.",
  },
  {
    id: "R-CAMPAIGN-WEAPON",
    title: "Add flat damage to a levelling weapon",
    minimum: 16,
    goal: "Keep a useful Magic weapon roll and add physical or elemental damage.",
    source: essence,
    steps: [
      magic(
        "Pick one Lesser essence that matches the damage your skill uses.",
        one(
          ...["Abrasion", "Flames", "Ice", "Electricity"].map(
            (x) => "Lesser Essence of " + x,
          ),
        ),
      ),
    ],
    stop: "Compare the Rare weapon with your equipped weapon. Socket, rune and finishing steps are outside this check.",
  },
  {
    id: "S-GOLD-RING",
    base: "Gold Ring",
    title: "Add rarity to a Gold Ring",
    category: "Rings",
    goal: "Keep the Gold Ring base and add 15–18% item rarity.",
    source: db + "Greater_Essence_of_Opulence",
    steps: [
      magic(
        "Use Greater Opulence if the current rolls suit your build.",
        one("Greater Essence of Opulence"),
      ),
    ],
    stop: "Stop after the upgrade. Check the actual rarity. This makes no prediction about resale.",
  },
  {
    id: "R-OPEN-TRANS-AUG-REGAL",
    quick: 2,
    title: "Inspect each roll before Regal",
    goal: "Build two useful Magic affixes before paying for a random Rare upgrade.",
    source: currency,
    steps: [
      trans,
      aug,
      {
        ...magic(
          "Only if you want both rolls, use Regal for one random extra affix.",
          one("Regal Orb"),
        ),
        count: 2,
      },
    ],
    stop: "Stop on any unwanted roll or at Rare. Never assume a rescan confirms a craft.",
  },
  {
    id: "R-OPEN-PERFECT-TRANS-AUG",
    title: "Open a high-level base with Perfect orbs",
    minimum: 70,
    goal: "Target higher-level modifiers on a valuable base. Whole-type exceptions can still roll below level 70.",
    source: db + "Minimum_Modifier_Level",
    steps: [
      {
        ...trans,
        instruction:
          "Use Perfect Transmutation only if the base justifies the cost.",
        choices: one("Perfect Orb of Transmutation"),
      },
      {
        ...aug,
        instruction:
          "If the first roll is useful, add the second with Perfect Augmentation.",
        choices: one("Perfect Orb of Augmentation"),
      },
    ],
    stop: "Stop after two rolls or immediately on a miss. Compare an essence with Regal separately.",
  },
  {
    id: "R-OPEN-ALCH-JUNK-BASE",
    priority: 6,
    title: "Roll four affixes on a spare base",
    goal: "Create a Rare in one action on a disposable Normal base.",
    source: currency,
    steps: [
      {
        rarity: "Normal",
        instruction:
          "Use one Alchemy only if a random result is acceptable. No specific prefix split is assumed.",
        choices: one("Orb of Alchemy"),
      },
    ],
    stop: "Reassess all four rolls. Magic replacement behaviour is outside this recipe.",
  },
  {
    id: "R-ESSENCE-MAGIC-TO-RARE",
    priority: 4,
    quick: 1,
    title: "Choose a guaranteed Rare upgrade",
    goal: "Keep the Magic rolls and add a specific compatible modifier.",
    source: essence,
    steps: [
      magic(
        "Compare the guaranteed ranges below. Use only one essence. Check crafted modifier restrictions first.",
        one(...ordinary),
      ),
    ],
    stop: "Stop after the upgrade. Confirm the new modifier before planning a follow-up.",
  },
  {
    id: "S-REGAL-SIDE",
    title: "Choose the side of a Regal upgrade",
    goal: "Retain both Magic rolls and constrain the extra affix to one side.",
    source: omen,
    steps: [
      {
        ...magic(
          "Activate the chosen Coronation omen before using Regal. The specific modifier is random.",
          sideChoices("Regal Orb", "Coronation"),
        ),
        count: 2,
      },
    ],
    stop: "Stop at Rare and inspect the new affix. No second omen is assumed.",
  },
  {
    id: "R-EXALT-SIDE-FILL",
    version: 2,
    title: "Fill one side without removing rolls",
    goal: "Spend one open prefix or suffix slot while preserving the other side.",
    source: omen,
    steps: [
      rare(
        "Use one Exalted Orb. Activate a side omen only when both sides have space and you want to force one.",
        [["Exalted Orb"], ...sideChoices("Exalted Orb", "Exaltation")],
      ),
    ],
    stop: "Stop after one addition. If the roll misses, review the risk before removing anything.",
  },
  {
    id: "R-PERFECT-EXALT-DOUBLE",
    version: 2,
    double: true,
    title: "Add two high-level affixes on one side",
    minimum: 50,
    goal: "Fill two free slots on the same side. The level 50 floor has exceptions.",
    source: "https://mobalytics.gg/poe-2/guides/omen-crafting",
    steps: [
      rare(
        "Activate Greater Exaltation and, only if both sides are open, the chosen side omen, then use one Perfect Exalted Orb.",
        [
          ["Perfect Exalted Orb"],
          ...sideChoices("Perfect Exalted Orb", "Exaltation"),
        ].map((set) => [...set, "Omen of Greater Exaltation"]),
      ),
    ],
    stop: "Rescan both additions. This uses two slots even if neither roll is useful.",
  },
  {
    id: "S-QUALITY",
    parallel: true,
    title: "Scale a matching modifier with quality",
    goal: "Improve a matching explicit tag on jewellery or a jewel.",
    source: db + "Catalysts",
    steps: (["Magic", "Rare"] as const).map((rarity) => ({
      rarity,
      instruction:
        "Check the current quality first. Use one matching catalyst only if replacing the old quality is acceptable.",
      choices: one(...catalysts.map((c) => c.name)),
    })),
    stop: "Check the rounded change and the cap. Stop if the stat does not improve.",
  },
  {
    id: "S-LIGHT",
    title: "Remove a single desecrated modifier",
    guard: "desecrated",
    goal: "Preserve ordinary affixes while removing one unwanted desecrated roll.",
    source: omen,
    steps: [
      rare(
        "Confirm that the listed roll is expendable. Activate Light before Annulment.",
        [["Orb of Annulment", "Omen of Light"]],
      ),
    ],
    stop: "Stop after removal and check the freed slot.",
  },
  {
    id: "R-FORGEMARK-NEAR-FINISHED",
    title: "Replace a weak affix with a Forgemark",
    guard: "mark",
    goal: "Trade one ordinary roll for a random permanent replacement, even on full gear. Direct tier upgrades require item level 35 or lower.",
    source: db + "Forgemarks",
    steps: [
      rare(
        "Check the selected affix in game. Each price covers one mark. Reforge only if you accept losing the original roll.",
        one(...marks.flatMap((m) => m.names)),
      ),
    ],
    stop: "Check the fractured result. Further marks are blocked.",
  },
  {
    id: "R-UPGRADE-FORGEMARK-LEVELING",
    mark: "upgrade",
    title: "Upgrade a levelling affix",
    guard: "mark",
    goal: "Raise a non-top tier on item level 35 or lower.",
    source: db + "Upgrading_Forgemarks",
    steps: [
      rare(
        "Choose an eligible ordinary modifier and confirm the upgrade at the bench.",
        one(...marks.map((m) => m.upgrade)),
      ),
    ],
    stop: "Rescan the fractured item.",
  },
  {
    id: "R-BLOODMARK-EXCLUSIVE",
    mark: "suffix",
    title: "Replace an ordinary suffix with a Bloodmark",
    minimum: 65,
    guard: "mark",
    goal: "Trade one chosen ordinary suffix for a random exclusive Bloodforged roll. Check for an existing mark or fracture first.",
    source: db + "Bloodmarks",
    steps: [
      rare(
        "Confirm that the bench accepts the chosen suffix before committing. Apply one compatible vial only.",
        one(...bloodvials.map((v) => v.name)),
      ),
    ],
    stop: "Check all marks before reforging. Even a poor outcome is permanent.",
  },
  {
    id: "R-DESECRATE-LAST-SLOT",
    slots: "open",
    title: "Desecrate an open affix",
    goal: "Reserve an open slot and choose a roll at the Well of Souls.",
    source: "https://mobalytics.gg/poe-2/guides/abyss-crafting",
    steps: [
      rare(
        "Use one compatible bone. Activate Necromancy first only when both sides are open and you need a specific side.",
        bones.flatMap((b) => [[b.name], ...sideChoices(b.name, "Necromancy")]),
      ),
    ],
    stop: "Reveal at the Well. If the result disappoints, rescan and price Light plus Annulment before committing to a retry.",
  },
  {
    id: "R-DESECRATE-FULL-SWAP",
    slots: "full",
    title: "Risk a random loss on full gear",
    goal: "Exchange one random modifier for a hidden roll. Every current affix is at risk.",
    source: db + "Desecrated_Modifiers",
    steps: [
      rare(
        "Use a bone only if losing any one existing roll is acceptable.",
        one(...bones.map((b) => b.name)),
      ),
    ],
    stop: "Reveal at the Well and rescan. Removing the new roll cannot restore the lost one.",
  },
  {
    id: "S-SIDE-WHITTLING",
    tie: true,
    title: "Check the lowest modifier on one side",
    goal: "Isolate a different affix than Whittling alone. Confirm the in-game highlight before spending.",
    source: omen,
    steps: [
      rare(
        "Activate the listed side omen and Whittling. Hover Chaos before use.",
        sideChoices("Chaos Orb", "Erasure").map((names) => [
          ...names,
          "Omen of Whittling",
        ]),
      ),
    ],
    stop: "Stop on any mismatch or multiple highlighted modifiers. Rescan after one replacement.",
  },
  {
    id: "S-DOUBLE-EXALT",
    title: "Compare two Exalts with a double roll",
    goal: "Compare two separate uses against one orb with Greater Exaltation, grade for grade.",
    source: omen,
    steps: [
      rare(
        "For a bundle activate Greater Exaltation before the orb. For separate rolls leave it off and reassess after the first.",
        ["Exalted Orb", "Greater Exalted Orb", "Perfect Exalted Orb"].map(
          (n) => [n, "Omen of Greater Exaltation"],
        ),
      ),
    ],
    stop: "Only bundle if committed to both rolls. Stop on a valuable first hit when rolling separately.",
  },
  {
    id: "R-ANNUL-SIDE",
    title: "Remove a lone affix on one side",
    guard: "isolated",
    goal: "Free one slot without removing a roll from the opposite side.",
    source: omen,
    steps: [
      rare(
        "Only if the named affix is unwanted, activate the matching Annulment omen before using Annulment.",
        sideChoices("Orb of Annulment", "Annulment"),
      ),
    ],
    stop: "Stop if you want to keep the named roll. After removal, check the open slot.",
  },
  {
    id: "R-CHAOS-ERASURE-LONE-MOD",
    title: "Replace a lone affix with Chaos",
    guard: "isolated",
    goal: "Constrain which roll is lost. The replacement can land on either available side.",
    source: omen,
    steps: [
      rare(
        "Only if the named roll is disposable, activate the matching Erasure omen before using Chaos.",
        sideChoices("Chaos Orb", "Erasure"),
      ),
    ],
    stop: "Stop on an unwanted replacement. Do not repeat without checking the new sides.",
  },
  {
    id: "R-CHAOS-WHITTLING",
    title: "Replace the lowest-level affix",
    guard: "lowest",
    goal: "Replace a unique lowest spawn level. Modifier tier numbers do not determine the target.",
    source: omen,
    steps: [
      rare(
        "Confirm the named affix is worth losing. Activate Whittling before using Chaos.",
        [["Chaos Orb", "Omen of Whittling"]],
      ),
    ],
    stop: "Stop if the lowest roll is valuable or tied. Check the replacement before considering any further spend.",
  },
];

export const library = [
  ...active,
  ...[...early, ...notes].map((n): Recipe => ({ ...n, steps: [] })),
].map((r) => ({
  ...r,
  patch: release.patch,
  revision: r.version ?? 1,
  league: exchangeLeague,
}));
export type Entry = (typeof library)[number];
export function availableRecipes(
  unavailable: readonly string[] = [],
  resolved?: Entry[],
) {
  if (resolved) return [...resolved, ...library.filter((r) => r.reason)];
  if (!unavailable.length) return library;
  return library.flatMap((recipe) => {
    const steps = recipe.steps.map((step) => ({
      ...step,
      choices: step.choices.filter((choice) =>
        choice.every((name) => !unavailable.includes(name)),
      ),
    }));
    return steps.some(
      (s, i) => !s.choices.length && recipe.steps[i]!.choices.length,
    )
      ? []
      : [{ ...recipe, steps }];
  });
}
export type Match = { id: string; step: number; options: Advice["rows"] };
export function requirements(r: Entry) {
  return [
    r.base ?? r.category,
    r.minimum && "iLvl " + r.minimum + "+",
    r.speed && r.speed + "%+ movement speed",
    r.resistance && "elemental resistance",
    r.required && "cast speed",
    r.slots === "open" && "open slot",
    r.slots === "full" && "six ordinary affixes",
    r.mark === "suffix" && "ordinary suffix",
    r.guard === "isolated" && "one affix on the chosen side",
    r.guard === "lowest" && "unique lowest level",
    r.guard === "desecrated" && "one desecrated affix",
    [...new Set(r.steps.map((s) => s.rarity))].join(" or "),
  ]
    .filter(Boolean)
    .join(" · ");
}
export function matchRecipes(view?: View, advice?: Advice): Match[] {
  const input = view?.input;
  if (!input || !advice || view.preview || advice.preview || scopeError(input))
    return [];
  const { installed, rarity, restriction } = input;
  const speed = installed.findIndex((t) => t.group === "MovementVelocity");
  const resist = installed.some((t) =>
    ["FireResistance", "ColdResistance", "LightningResistance"].includes(
      t.group,
    ),
  );
  const max = capacity(input, rarity);
  const total = max.Prefix + max.Suffix;
  const out: Match[] = [];
  for (const recipe of availableRecipes(view?.unavailable, view?.recipes)) {
    if (
      (recipe.slots === "open" &&
        input.occupied.Prefix + input.occupied.Suffix >= total) ||
      (recipe.slots === "full" &&
        input.occupied.Prefix + input.occupied.Suffix !== total) ||
      recipe.stopAt?.includes(rarity) ||
      recipe.reason ||
      (recipe.category && recipe.category !== input.category) ||
      (recipe.base && recipe.base !== input.base) ||
      (recipe.minimum && input.level < recipe.minimum)
    )
      continue;
    if (
      (recipe.speed && (input.rolled[speed]?.[0] ?? 0) < recipe.speed) ||
      (recipe.resistance && !resist) ||
      (recipe.required && !installed.some((t) => t.group === recipe.required))
    )
      continue;
    if (
      recipe.guard === "desecrated"
        ? restriction !== "Desecrated"
        : !!restriction &&
          !(recipe.guard === "mark" && restriction === "Desecrated")
    )
      continue;
    if (
      recipe.guard === "lowest" &&
      installed.filter(
        (t) => t.level === Math.min(...installed.map((x) => x.level)),
      ).length !== 1
    )
      continue;
    const step = recipe.steps.findIndex(
      (s) =>
        s.rarity === rarity &&
        (s.count === undefined || s.count === installed.length),
    );
    if (step < 0) continue;
    const current = recipe.steps[step]!;
    if (current.blocked) continue;
    const options = current.choices.flatMap((names, index) => {
      const ids = current.ids?.[index] ?? names.map(resourceId);
      const action = current.actionIds?.[index];
      if (
        recipe.guard === "isolated" &&
        !sides.some(
          (side) =>
            input.occupied[side] === 1 &&
            isolatedSides.get(ids[1] ?? "") === side,
        )
      )
        return [];

      if (
        recipe.double &&
        names.length === 2 &&
        input.occupied.Prefix < max.Prefix &&
        input.occupied.Suffix < max.Suffix
      )
        return [];
      const row = advice.rows.find(
        (r) =>
          r.kind !== "Check" &&
          (!action || r.actionId === action) &&
          r.inputs.length === names.length &&
          ids.every((id, i) => r.inputs[i]!.id === id),
      );
      return row ? [row] : [];
    });
    if (options.length) out.push({ id: recipe.id, step, options });
  }
  return out;
}
// Only reviewed, immutable definitions can be exchanged before the Studio validator.
export function encodeRecipe(recipe: Entry) {
  if (recipe.reason) throw Error("Inactive recipe.");
  return JSON.stringify(recipe, null, 2);
}
export function decodeRecipe(text: string, source = library) {
  if (text.length > 64000) throw Error("Recipe exceeds 64,000 characters.");
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    throw Error("Invalid recipe JSON.");
  }
  if (!input || typeof input !== "object" || !("id" in input))
    throw Error("Recipe ID missing.");
  const recipe = source.find((r) => r.id === input.id);
  if (!recipe || recipe.reason) throw Error("Unknown or inactive recipe.");
  if (!("patch" in input) || input.patch !== recipe.patch)
    throw Error("Incompatible patch.");
  // JSON object keys may be reordered by the editor. Ordered arrays are significant.
  function sameDefinition(a: unknown, b: unknown): boolean {
    if (a === b) return true;
    if (
      !a ||
      !b ||
      typeof a !== "object" ||
      typeof b !== "object" ||
      Array.isArray(a) !== Array.isArray(b)
    )
      return false;
    return (
      Object.keys(a).length === Object.keys(b).length &&
      Object.entries(a).every(
        ([key, value]) =>
          Object.hasOwn(b, key) &&
          sameDefinition(value, (b as Record<string, unknown>)[key]),
      )
    );
  }
  if (!sameDefinition(recipe, input))
    throw Error(
      "Definition differs from the reviewed version. Check the revision, fields and step order.",
    );
  return recipe;
}

export function recipeMismatch(
  r: Entry,
  input: View["input"] | undefined,
  block: string,
  advice?: Advice,
) {
  const step = r.steps.find(
    (s) =>
      s.rarity === input?.rarity &&
      (s.count === undefined || s.count === input?.installed.length),
  );
  if (input && r.stopAt?.includes(input.rarity))
    return r.stop ?? "Stop and reassess.";
  if (step?.blocked) return step.blocked;
  if (block || !input) return block;
  if (r.category && r.category !== input.category)
    return (
      "Requires " + r.category + ". The last scan was " + input.category + "."
    );
  if (r.base && r.base !== input.base) return "Requires " + r.base + ".";
  if (r.minimum && input.level < r.minimum)
    return (
      "Item level " +
      input.level +
      " is below this recipe’s target of " +
      r.minimum +
      "."
    );
  if (!r.steps.some((s) => s.rarity === input.rarity))
    return "No " + input.rarity + " step in this recipe. Stop and reassess.";
  if (r.speed) {
    const speed =
      input.rolled[
        input.installed.findIndex((t) => t.group === "MovementVelocity")
      ]?.[0] ?? 0;
    if (speed < r.speed)
      return (
        "Requires " +
        r.speed +
        "% movement speed. This scan has " +
        speed +
        "%."
      );
  }
  if (r.tie)
    return (
      advice?.limits.filter((l) => l.includes("Whittling tie")).join(" ") ||
      "No additional isolated target. Compare Whittling alone or a single Erasure omen."
    );
  if (r.guard === "lowest")
    return "A unique eligible lowest-level modifier could not be verified.";
  if (r.guard === "isolated")
    return "A safe, isolated removal could not be verified.";
  const names = r.steps.flatMap((s) => s.choices.flat());
  return (
    advice?.limits.find((l) => names.some((n) => l.startsWith(n + " ·"))) ?? ""
  );
}

export function orderRecipes(matches: ReadonlyMap<string, unknown>) {
  const priority = (entry: Entry) =>
    matches.has(entry.id) ? 0 : entry.reason ? 2 : 1;
  return (a: Entry, b: Entry) => priority(a) - priority(b);
}
