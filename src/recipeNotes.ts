// Reviewed research leads. Never executed or used as live steps.
export const notes = [
  {
    id: "R-FRACTURE-SNIPE",
    title: "Protect a valuable affix",
    goal: "Lock a desired roll among eligible Rare modifiers.",
    reason:
      "The full fracture eligibility set and miss outcomes are unverified.",
    source: "https://poe2db.tw/us/Stackable_Currency",
  },
  {
    id: "R-FRACTURE-ISOLATE-CHAOS",
    title: "Isolate a fractured roll",
    goal: "Preserve one roll through Chaos replacements.",
    reason:
      "Repeated replacements on fractured items lack validated stop conditions.",
    source: "https://poe2db.tw/us/Stackable_Currency",
  },
  {
    id: "R-FRACTURE-BREACH-JEWELLERY",
    title: "Breach quality jewellery",
    goal: "Raise the quality ceiling with a locked modifier.",
    reason:
      "Exceptional quality caps and fracture interactions are unresolved.",
    source: "https://poe2db.tw/us/Version_1.0.0",
  },
  {
    id: "R-FORGEMARK-NEAR-FINISHED",
    title: "Repair near-finished gear",
    goal: "Replace weak modifiers while keeping strong rolls.",
    reason: "The bench state and replacement pools are unavailable.",
    source: "https://exilewise.com/poe2/reforging",
  },
  {
    id: "R-FORGEMARK-THEN-CHAOS",
    title: "Reforge before Chaos",
    goal: "Protect reforged rolls during later replacements.",
    reason: "The engine cannot derive removable groups after reforging.",
    source: "https://exilewise.com/poe2/reforging",
  },
  {
    id: "R-FORGEMARK-TIER-MIX",
    title: "Mix Forgemark tiers",
    goal: "Spend higher-tier materials selectively.",
    reason: "Combined mark floors and resulting groups need validation.",
    source: "https://exilewise.com/poe2/reforging",
  },
  {
    id: "R-FORGEMARK-CAMPAIGN",
    title: "Campaign reforging",
    goal: "Replace weak rolls on levelling gear.",
    reason: "Material and item-level requirements need independent fixtures.",
    source: "https://exilewise.com/poe2/reforging",
  },
  {
    id: "R-UPGRADE-FORGEMARK-LEVELING",
    title: "Upgrade a levelling affix",
    goal: "Improve a useful roll with an upgrading mark.",
    reason: "Tier progression and bench eligibility are unchecked.",
    source: "https://exilewise.com/poe2/reforging",
  },
  {
    id: "R-BLOODMARK-EXCLUSIVE",
    title: "Bloodvial suffixes",
    goal: "Target an exclusive suffix family.",
    reason: "Vial pools and slot restrictions are not modelled.",
    source: "https://exilewise.com/poe2/reforging",
  },
  {
    id: "R-DESECRATE-LAST-SLOT",
    title: "Desecrate the final slot",
    goal: "Fill a remaining slot with a revealed modifier.",
    reason: "The reveal choices and bone restrictions are unverified.",
    source: "https://poe2db.tw/us/Desecrated_Modifiers",
  },
  {
    id: "R-DESECRATE-FACTION",
    title: "Faction desecration",
    goal: "Narrow weapon or jewellery reveals to one faction.",
    reason: "Faction pools and omen combinations lack validation.",
    source: "https://poe2db.tw/us/Omen",
  },
  {
    id: "R-DESECRATE-FULL-SWAP",
    title: "Desecrate full gear",
    goal: "Exchange a roll for a desecrated modifier.",
    reason: "The loss pool and reveal on full gear are unverified.",
    source: "https://poe2db.tw/us/Desecrated_Modifiers",
  },
  {
    id: "R-PUTREFACTION-JEWELS",
    title: "Putrefaction jewels",
    goal: "Evaluate an irreversible jewel transformation.",
    reason: "Corruption and full replacement outcomes are unsupported.",
    source: "https://poe2db.tw/us/Omen",
  },
  {
    id: "INV-DESECRATE-4TH-FRACTURE",
    title: "Desecration as a fourth roll",
    goal: "Count a desecrated roll toward fracture eligibility.",
    reason:
      "Four fracturable modifiers are required. Desecrated rolls do not qualify.",
    source: "https://poe2db.tw/us/Stackable_Currency",
  },
  {
    id: "INV-BREACH-QUALITY-STACK",
    title: "Legacy Breach quality stack",
    goal: "Retain the quality bonus after removal.",
    reason: "The bonus is fractured and cannot be removed as assumed.",
    source: "https://poe2db.tw/us/Version_1.0.0",
  },
  {
    id: "INV-FIVE-MOD-JEWEL",
    title: "Legacy jewel slot trick",
    goal: "Remove the extra-slot modifier while keeping capacity.",
    reason: "The Contempt slot modifier is fractured.",
    source: "https://poe2db.tw/us/Version_1.0.0",
  },
  {
    id: "INV-FLUX-MULTI",
    title: "Legacy multi-resistance conversion",
    goal: "Convert several resistances in one operation.",
    reason:
      "Multiple conversions and stacked Chaos resistance are unsupported.",
    source: "https://www.poe2wiki.net/wiki/Void_Flux",
  },
  {
    id: "INV-HOMOG-TAG-SLAM",
    title: "Homogenising omens",
    goal: "Constrain an addition to an existing modifier type.",
    reason:
      "Drops disabled. Standard exchange access does not establish league availability.",
    source: "https://poe2db.tw/us/Version_0.5.0",
  },
  {
    id: "INV-RECOMBINATOR",
    title: "Legacy Recombinator",
    goal: "Merge desirable modifiers from two bases.",
    reason: "The Recombinator was disabled in 0.5.0.",
    source: "https://poe2db.tw/us/Version_0.5.0",
  },
  {
    id: "INV-OMEN-CORRUPTION",
    title: "Legacy forced corruption",
    goal: "Force a change during corruption.",
    reason: "The omen became unobtainable in 0.5.0.",
    source: "https://poe2db.tw/us/Version_0.5.0",
  },
  {
    id: "INV-PRE05-SANCTIFY",
    title: "Legacy Sanctification reroll",
    goal: "Randomise values independently of existing rolls.",
    reason: "Sanctification scales current values since 0.5.0.",
    source: "https://poe2db.tw/us/Version_0.5.0",
  },
  {
    id: "INV-SPELL-SUFFIX-STAFF",
    title: "Legacy staff spell suffix",
    goal: "Target the historical high spell-level suffix.",
    reason:
      "Current staff spell levels use a prefix. The legacy suffix is unavailable.",
    source: "https://poe2db.tw/us/Version_1.0.0",
  },
  {
    id: "INV-FOCUS-PERFECT-SORCERY",
    title: "Perfect Sorcery on a focus",
    goal: "Add spell levels to a focus.",
    reason: "The listed classes are wands and staves.",
    source: "https://poe2db.tw/us/Perfect_Essence_of_Sorcery",
  },
  {
    id: "R-CATALYST-EXALT-JEWELLERY",
    title: "Bias a jewellery addition",
    goal: "Use matching catalyst quality to favour a modifier type on an Exalted addition.",
    reason:
      "Catalysing Exaltation spends quality. The scan cannot verify the bias or the proposed omen stack.",
    source: "https://poe2db.tw/us/Omen",
  },
  {
    id: "R-GOLD-RING-PROFIT",
    title: "Build a Gold Ring for resale",
    goal: "Retain useful Magic rolls and compare rarity upgrades before finishing.",
    reason:
      "The full sequence needs catalyst and desecration checks plus current resale evidence.",
    source: "https://poe2db.tw/us/Gold_Ring",
  },
  {
    id: "R-AMULET-SPIRIT-PLUS3",
    title: "Preserve Spirit and skill levels",
    goal: "Protect a fractured Spirit roll and a skill bonus while improving resistance.",
    reason:
      "Fracture, desecration and final Sanctification interactions remain unverified.",
    source: "https://poe2db.tw/us/Gold_Amulet",
  },
  {
    id: "R-JEWEL-FORGEMARK",
    title: "Reforge a jewel",
    goal: "Investigate replacing a weak jewel modifier with a Raw Bloodstone.",
    reason: "Jewel eligibility and bench outcomes are not modelled.",
    source: "https://poe2db.tw/us/Raw_Bloodstone",
  },
  {
    id: "R-JEWEL-BUDGET-BUY",
    title: "Compare buying a jewel",
    goal: "Compare a finished jewel with the cost of improving a weaker one.",
    reason:
      "A market comparison needs matching listings and a defined build target.",
    source: "https://poe2db.tw/us/Version_1.0.0",
  },
  {
    id: "R-FLUX-RES-FIX",
    title: "Convert elemental resistance",
    goal: "Change one eligible resistance to a desired element.",
    reason:
      "Flux target eligibility and equivalent roll conversion need validation.",
    source: "https://poe2db.tw/us/Blazing_Flux",
  },
  {
    id: "R-VOID-FLUX-CHAOS-RES",
    title: "Convert to chaos resistance",
    goal: "Use Void Flux to address a chaos resistance gap.",
    reason:
      "Conversion eligibility and duplicate chaos resistance conflicts need validation.",
    source: "https://poe2db.tw/us/Void_Flux",
  },
  {
    id: "R-QUALITY-50",
    title: "Explore exceptional quality",
    goal: "Compare ordinary quality with exceptional sources and corruption risk.",
    reason:
      "The 50% item cap does not establish an attainable outcome for this base.",
    source: "https://poe2db.tw/us/Version_1.0.0",
  },
  {
    id: "R-DIVINE-THEN-SANCTIFY",
    title: "Finish a Rare with Sanctification",
    goal: "Compare current rolls with a possible final Sanctification.",
    reason: "Rounding, downside and the final lock are not modelled.",
    source: "https://poe2db.tw/us/Omen",
  },
  {
    id: "R-VAAL-FINISH",
    title: "Consider final corruption",
    goal: "Weigh possible Vaal Orb outcomes on a completed item.",
    reason: "The simulator cannot price losses from irreversible corruption.",
    source: "https://poe2db.tw/us/Stackable_Currency",
  },
  {
    id: "R-HINEKORA-PREVIEW",
    title: "Inspect a protected preview",
    goal: "Evaluate the next currency outcome shown by Hinekora’s Lock.",
    reason:
      "Savant cannot read the in-game forecast. Changing the item invalidates it.",
    source: "https://poe2db.tw/us/Stackable_Currency",
  },
  {
    id: "R-DOUBLE-CORRUPT-ARCHITECT",
    title: "Assess a second corruption",
    goal: "Evaluate the risk of using an Architect’s Orb on corrupted equipment.",
    reason: "Corrupted scans are unsupported and the item can be destroyed.",
    source: "https://poe2db.tw/us/Stackable_Currency",
  },
  {
    id: "R-BLESSED-IMPLICIT",
    title: "Reroll an implicit",
    goal: "Target implicit values with Omen of the Blessed and a Divine Orb.",
    reason:
      "Implicit ranges and eligible targets need validation. Explicit Divine previews cannot verify this step.",
    source: "https://poe2db.tw/us/Omen",
  },
  {
    id: "R-SALVAGE-FAILED",
    title: "Salvage a failed base",
    goal: "Compare recoverable socket or quality materials with selling the item.",
    reason:
      "Exact salvage yields and alternative bench results are unverified.",
    source: "https://poe2db.tw/us/Salvage_Bench",
  },
  {
    id: "R-SELL-INTERMEDIATE",
    title: "Sell at a checkpoint",
    goal: "Compare the current sale value against the next craft after costs.",
    reason:
      "A stopping decision needs comparable prices and weighted outcome evidence.",
    source: "https://poe2db.tw/us/Currency_Exchange",
  },
  {
    id: "R-BUDGET-GEAR-ESS-DESEC",
    title: "Finish budget gear with desecration",
    goal: "Preserve useful Magic rolls with an essence and evaluate a final desecrated affix.",
    reason:
      "Essence upgrades are supported separately. Desecration pools and follow-up costs remain unverified.",
    source: "https://poe2db.tw/us/Desecrated_Modifiers",
  },
  {
    id: "R-HOARD-CHAOS",
    title: "Review a Chaos reserve",
    goal: "Compare projected Chaos Orb demand against present exchange costs.",
    reason:
      "This is a speculative market idea. Exchange quotes alone cannot predict future demand.",
    source: "https://poe2db.tw/us/Currency_Exchange",
  },
];
export const early = [
  {
    id: "R-CHANCE-SNIPE",
    title: "Target a Unique base",
    goal: "Consider Chance on a compatible Normal base.",
    reason:
      "Conversion eligibility and destruction risk need a verified Unique pool.",
    source: "https://poe2db.tw/us/Stackable_Currency",
  },
  {
    id: "R-PERFECT-ESSENCE-SIDE-SWAP",
    title: "Replace a roll with a Perfect essence",
    goal: "Control the side that loses a modifier.",
    reason: "The crafted slot, conflicts and replacement need verification.",
    source: "https://poe2db.tw/us/Essence",
  },
  {
    id: "R-ALLOY-SIDE-SWAP",
    title: "Use an Alloy on one side",
    goal: "Protect the opposite affix side with Crystallisation.",
    reason: "The anvil state and replacement groups are unavailable.",
    source: "https://poe2db.tw/us/Omen",
  },
  {
    id: "R-WAND-PERFECT-SORCERY",
    title: "Finish a caster weapon with spell levels",
    goal: "Retain cast speed and add spell levels.",
    reason:
      "Perfect Sorcery needs a verified crafted slot and safe removal. Foci are excluded.",
    source: "https://poe2db.tw/us/Perfect_Essence_of_Sorcery",
  },
  {
    id: "R-PERFECT-EXALT-ANNUL-LOOP",
    title: "Retry an affix with Perfect Exalted Orbs",
    goal: "Alternate additions and removals to pursue a tier.",
    reason:
      "Repeated losses, budgets and recovery require branching validation.",
    source: "https://poe2db.tw/us/Stackable_Currency",
  },
];
