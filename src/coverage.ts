import { essences, catalysts } from "./resources";
import {
  modifierFloor,
  currencies,
  currentPatch,
  type Currency,
} from "./crafting";
import type { Snapshot } from "./sessions";
export const currencySource = "https://poe2db.tw/us/Stackable_Currency";
export const exampleSource =
  "https://mobalytics.gg/poe-2/profile/raxxanterax/guides/path-of-exile-2-beginner-s-guide";
const patchNotes = "https://poe2db.tw/us/Version_1.0.0";
const crafting = "https://poe2db.tw/us/Crafting";
const abyss = "https://poe2db.tw/us/Desecrated_Modifiers";
const omens = "https://poe2db.tw/us/Omen";
export type Rule = {
  name: string;
  family: string;
  patch: string;
  status: "Validated" | "Partial" | "Unsupported";
  requires: string;
  effect: string;
  limit: string;
  source: string;
  action?: Currency["id"];
};
const starter: Rule[] = currencies.map((c) => ({
  name: c.name,
  family: "Core",
  patch: currentPatch,
  status: "Validated",
  requires:
    c.from + " equipment" + (c.id === "augment" ? " with one open affix" : ""),
  effect: c.to + " · add one modifier",
  limit:
    "Base currency only. Identified, unrestricted reference bases without active omens. Roll odds unknown.",
  source: currencySource,
  action: c.id,
}));
function entry(
  family: string,
  name: string,
  requires: string,
  effect: string,
  limit: string,
  source = currencySource,
  unsupported = false,
): Rule {
  return {
    family,
    name,
    requires,
    effect,
    limit,
    source,
    status: unsupported ? "Unsupported" : "Partial",
    patch: currentPatch,
  };
}
const additions = [
  entry(
    "Core",
    "Exalted Orb",
    "Rare · open slot",
    "Add one random affix",
    "Explore verified tiers in Crafting. Pool coverage is partial.",
  ),
  entry(
    "Core",
    "Chaos Orb",
    "Rare · removable affix",
    "Replace one random affix",
    "Explore one loss and replacement in Crafting. Protected interactions unverified.",
  ),
];
const tiers = [...starter, ...additions].flatMap((base) =>
  (["Greater", "Perfect"] as const).map((tier) =>
    entry(
      "Tier variants",
      tier + " " + base.name,
      base.requires,
      base.effect +
        " · minimum modifier level " +
        modifierFloor(base.action, tier),
      "Preview applies the level floor. Whole-type exceptions unresolved.",
    ),
  ),
);
export const rules: Rule[] = [
  ...starter,
  ...[...new Set(essences.map((e) => e.name))].map((name) => {
    const matches = essences.filter((e) => e.name === name);
    const first = matches[0]!;
    return entry(
      "Essences",
      name,
      first.rare
        ? "Rare · random removal"
        : "Magic → Rare · preserve existing affixes",
      matches
        .map((e) => e.classes.join(", ") + " · " + e.side + " · " + e.effect)
        .join(" / "),
      first.rare
        ? "Verify group conflicts and removal before spending."
        : "Requires compatible class, group and slot.",
      first.source,
    );
  }),
  ...catalysts.map((c) =>
    entry(
      "Quality",
      c.name,
      c.refined ? "Jewels" : "Rings or amulets",
      "Enhance " + c.tag + " modifiers",
      "Replaces other quality. Check cap and rounding.",
      "https://poe2db.tw/us/Catalysts",
    ),
  ),
  ...additions,
  ...tiers,
  entry(
    "Core",
    "Orb of Alchemy",
    "Normal or Magic",
    "Rare with four random affixes",
    "Magic replacement behaviour unverified.",
  ),
  entry(
    "Core",
    "Orb of Annulment",
    "Removable modifier",
    "Remove a random modifier",
    "Protected modifiers and last-affix behaviour unchecked.",
  ),
  entry(
    "Core",
    "Divine Orb",
    "Variable numeric rolls",
    "Reroll values",
    "Preview single-value extremes. Linked rolls unverified.",
  ),
  entry(
    "Core",
    "Orb of Chance",
    "Eligible Normal base",
    "Unique conversion or destruction",
    "Unique pool and odds unknown.",
  ),
  entry(
    "Core",
    "Fracturing Orb",
    "Rare · four fracturable affixes",
    "Lock a random eligible modifier",
    "Desecrated modifiers excluded. Other eligibility unchecked.",
    patchNotes,
  ),
  entry(
    "Core",
    "Hinekora's Lock",
    "Modifiable equipment",
    "Preview the next currency result",
    "Changing the item clears foresight. Result unavailable to Savant.",
    currencySource,
    true,
  ),
  entry(
    "Core",
    "Mirror of Kalandra",
    "Copyable item",
    "Produce a mirrored copy",
    "Copy restrictions unverified.",
    currencySource,
    true,
  ),
  entry(
    "Core",
    "Scroll of Wisdom",
    "Unidentified item",
    "Reveal hidden modifiers",
    "Rescan to observe the result.",
  ),
  entry(
    "Essences",
    "Lesser, regular and Greater Essences",
    "Magic · compatible essence and class",
    "Upgrade to Rare with a specified modifier",
    "See the individual currency entries for class and tier.",
    crafting,
  ),
  entry(
    "Essences",
    "Perfect Essences",
    "Rare · compatible class",
    "Replace a random affix with a guaranteed modifier",
    "Removal pool and guarantee interactions unchecked.",
    crafting,
  ),
  entry(
    "Essences",
    "Corrupted Essences",
    "Compatible rare equipment",
    "Apply an essence-specific effect",
    "Hysteria, Delirium, Horror, Insanity, Abyss and Breach need separate checks.",
    "https://poe2db.tw/us/Currency_Exchange",
    true,
  ),
  entry(
    "Essences",
    "Essence of the Breach",
    "Eligible equipment",
    "Fracture a maximum quality modifier",
    "Existing quality and fracture interactions unknown.",
    patchNotes,
  ),
  ...[
    ["the Blessed", "Divine Orb", "Reroll only implicits"],
    ["Sanctification", "Divine Orb on Rare equipment", "Sanctify the item"],
    [
      "the Sovereign",
      "Weapon or jewellery desecration",
      "Guarantee a Ulaman modifier",
    ],
    [
      "the Liege",
      "Weapon or jewellery desecration",
      "Guarantee an Amanamu modifier",
    ],
    [
      "the Blackblooded",
      "Weapon or jewellery desecration",
      "Guarantee a Kurgal modifier",
    ],
    [
      "Putrefaction",
      "Desecration",
      "Replace all affixes with unrevealed modifiers and corrupt",
    ],

    ...[
      ["Alchemy", "Orb of Alchemy", "Maximise"],
      ["Coronation", "Regal Orb", "Restrict additions to"],
      ["Exaltation", "Exalted Orb", "Restrict additions to"],
      ["Erasure", "Chaos Orb", "Restrict removal to"],
      ["Annulment", "Orb of Annulment", "Restrict removal to"],
      [
        "Crystallisation",
        "Alloy, Perfect or corrupted essence",
        "Restrict removal to",
      ],
      ["Necromancy", "Abyssal bone", "Restrict desecration to"],
    ].flatMap(([name, input, effect]) => [
      ["Sinistral " + name, input, effect + " prefixes"],
      ["Dextral " + name, input, effect + " suffixes"],
    ]),
    ["Homogenising Coronation", "Regal Orb", "Match an existing modifier type"],
    [
      "Homogenising Exaltation",
      "Exalted Orb",
      "Match an existing modifier type",
    ],
    ["Greater Exaltation", "Exalted Orb", "Add two affixes"],
    ["Greater Annulment", "Orb of Annulment", "Remove two affixes"],
    [
      "Catalysing Exaltation",
      "Exalted Orb",
      "Spend catalyst quality to favour matching modifiers",
    ],
    ["Whittling", "Chaos Orb", "Target the lowest modifier level for removal"],
    ["Abyssal Echoes", "Well of Souls", "Reroll reveal options once"],
    ["Light", "Orb of Annulment", "Target a desecrated modifier"],
    ["Corruption", "Vaal Orb", "Force a change on corruption"],
    ["Chance", "Orb of Chance", "Prevent item destruction"],
    [
      "the Ancients",
      "Orb of Chance",
      "Convert to a random Unique of the same class",
    ],
  ].map(([name, input, effect]) =>
    entry(
      "Omens",
      "Omen of " + name,
      "Active omen + " + input,
      effect!,
      name?.startsWith("Homogenising") || name === "Corruption"
        ? "Standard exchange only. Disabled for the current league."
        : "Activation alone costs nothing. Check supported combinations in Crafting.",
      name?.startsWith("Homogenising") || name === "Corruption"
        ? "https://poe2db.tw/us/Version_0.5.0"
        : omens,
      name?.startsWith("Homogenising") || name === "Corruption",
    ),
  ),
  entry(
    "Abyss",
    "Desecration · bones",
    "Rare · Jawbone, Rib, Collarbone or Cranium by class",
    "Add a hidden desecrated modifier",
    "Preserved bones only. Full gear risks a random removal. Reveal choices remain unknown.",
    crafting,
  ),
  entry(
    "Abyss",
    "Well of Souls",
    "Unrevealed desecrated modifier",
    "Choose a revealed modifier",
    "Choices and bloodline omens require manual inspection.",
    abyss,
  ),
  entry(
    "Quality",
    "Armourer's Scrap",
    "Armour",
    "Raise quality",
    "Quality cap unchecked.",
  ),
  entry(
    "Quality",
    "Blacksmith's Whetstone",
    "Martial weapon",
    "Raise quality",
    "Quality cap unchecked.",
  ),
  entry(
    "Quality",
    "Arcanist's Etcher",
    "Wand, staff or sceptre",
    "Raise quality",
    "Quality cap unchecked.",
  ),
  entry(
    "Quality",
    "Glassblower's Bauble",
    "Flask",
    "Raise quality",
    "Flask coverage incomplete.",
  ),
  entry(
    "Quality",
    "Breach Catalysts",
    "Compatible jewellery or jewel · matching catalyst",
    "Apply quality to matching modifier types",
    "Match explicit tags. Check replacement and exceptional caps.",
    "https://poe2db.tw/us/Catalysts",
  ),
  entry(
    "Sockets",
    "Artificer's Orb",
    "Eligible weapon or armour",
    "Add an augment socket",
    "Class-specific socket limits unchecked.",
  ),
  entry(
    "Sockets",
    "Runes, soul cores and talismans",
    "Compatible socket",
    "Apply the socketed augment effect",
    "Socket-bound and placement limits unchecked.",
    patchNotes,
  ),
  entry(
    "Sockets",
    "Orb of Extraction",
    "Socketed equipment",
    "Destroy equipment to retrieve unbound augments",
    "Socket-bound augments cannot be recovered.",
  ),
  entry(
    "Sockets",
    "Core Destabiliser",
    "Soul core",
    "Change or destroy a soul core",
    "Possible outputs unverified.",
    currencySource,
    true,
  ),
  entry(
    "Delirium",
    "Instilling · Liquid Emotions",
    "Amulet + emotion recipe",
    "Allocate a passive",
    "Recipe and overwrite checks unavailable.",
    "https://poe2db.tw/us/Liquid_Emotions",
  ),
  entry(
    "Delirium",
    "Ancient Liquid Emotions",
    "Time-Lost Jewel",
    "Apply specific jewel modifiers",
    "Recipes and interactions unverified.",
    "https://poe2db.tw/us/Liquid_Emotions",
    true,
  ),
  entry(
    "Vaal",
    "Vaal Orb",
    "Uncorrupted equipment",
    "Corrupt with an unpredictable result",
    "Regular crafting becomes restricted.",
  ),
  entry(
    "Vaal",
    "Architect's Orb",
    "Corrupted equipment or jewel",
    "Further change or destroy the item",
    "Outcome pool unknown.",
    currencySource,
    true,
  ),
  entry(
    "Vaal",
    "Vaal Cultivation Orb",
    "Unique item",
    "Replace Vaal modifiers or convert to a corrupted Unique",
    "Class and replacement rules unverified.",
    currencySource,
    true,
  ),
  entry(
    "Vaal",
    "Orbs of Sacrifice",
    "Rare with corruption enchantment · Yaomac, Kopec, Kamasa or Yugul by class",
    "Upgrade enchantment and remove a random modifier",
    "Removal pool unverified.",
    currencySource,
    true,
  ),
  entry(
    "Vaal",
    "Vaal Infusers",
    "Armourer, Blacksmith, Arcanist or Catalysing variant by class",
    "Raise quality beyond the usual cap with corruption risk",
    "Success and corruption odds unknown.",
  ),
  entry(
    "Runic",
    "Alloys",
    "Rare · compatible equipment and alloy",
    "Replace an affix with a guaranteed modifier",
    "Variant pools and Crystallisation interaction unchecked.",
  ),
  ...[
    "Blazing · Fire",
    "Chilling · Cold",
    "Crackling · Lightning",
    "Void · Chaos",
  ].map((pair) => {
    const [name, target] = pair.split(" · ");
    return entry(
      "Runic",
      name + " Flux",
      "Convertible elemental resistance",
      "Convert a random eligible resistance to " + target,
      "Hybrid resistance and protected modifiers unchecked.",
    );
  }),
  entry(
    "Runic",
    "Perfect Flux",
    "Item with granted skills",
    "Upgrade skills to level 20",
    "Eligible skill types unverified.",
  ),
  entry(
    "Runic",
    "Aldur’s Legacy",
    "Eligible Unique equipment",
    "Obtain a socket-bound rune",
    "Cannot return to the original Unique. Other restrictions unknown.",
    patchNotes,
    true,
  ),
  ...[
    [
      "Iron",
      "Weapon or quiver",
      "Crimson, Sanguine or Sovereign Iron",
      "Sanguar Resin",
    ],
    [
      "Hide",
      "Armour or belt",
      "Scarlet, Incurable or Undying Hide",
      "Sanguar Thread",
    ],
    [
      "Gold",
      "Amulet or ring",
      "Vermilion, Auric or Eternal Gold",
      "Sanguar Oil",
    ],
  ].flatMap(([name, target, input, upgrade]) => [
    entry(
      "Reforging",
      name + " Forgemark",
      target + " + " + input,
      "Replace a chosen modifier with a mark for reforging",
      "Bench options and locking risk unverified.",
      currencySource,
      true,
    ),
    entry(
      "Reforging",
      upgrade!,
      target + " + selected affix",
      "Mark a tier upgrade at the Reforging Bench",
      "Tier ceiling and success conditions unknown.",
      currencySource,
      true,
    ),
  ]),
  entry(
    "Reforging",
    "Raw Bloodstone",
    "Jewel + chosen modifier",
    "Apply a Forgemark",
    "Jewel rules unverified.",
    currencySource,
    true,
  ),
  entry(
    "Reforging",
    "Bloodmarks",
    "Suffix + Bloodvial of Komaki, Eldra, Rithva or Sevira by class",
    "Replace the selected suffix with a Bloodmark",
    "One eligible suffix. Verify the target in game. Outcome weights unknown.",
    "https://poe2db.tw/us/Bloodmarks",
  ),
  entry(
    "Reforging",
    "Reforging Bench",
    "Marked item",
    "Resolve the Forgemark",
    "Replacement choices and locked outcomes unverified.",
    patchNotes,
    true,
  ),
  entry(
    "Reforging",
    "Forgemaster’s Bench",
    "Matching input items",
    "Combine eligible items into a new result",
    "Formerly Reforging Bench. Recipes unverified.",
    patchNotes,
    true,
  ),
];
export const sourceURLs = new Set([
  ...rules.map((r) => r.source),
  exampleSource,
]);
type Scan = Pick<Snapshot, "item" | "guide">;
export function availability(rule: Rule, snap?: Scan | null) {
  const review = (why: string) => ({ state: "Review", why });
  if (!snap) return review("Scan equipment or paste it in Crafting.");
  const { guide: g } = snap;
  if (g.context.error) return review(g.context.error);
  if (g.context.preview)
    return review("Confirm the league and patch, then rescan.");
  if (g.context.patch !== rule.patch)
    return review("Outside the catalogue patch.");
  if (!rule.action) return review("No validated item check for this mechanic.");
  if (g.issue) return review(g.issue);
  const action = g.actions.find((a) => a.id === rule.action);
  if (!action) return review("No matching action.");
  if (action.reason)
    return {
      state: action.blocked ? "Blocked" : "Review",
      why: action.reason,
    };
  return {
    state: "Eligible",
    why: "Base action only · no omen or tier modifier.",
  };
}
