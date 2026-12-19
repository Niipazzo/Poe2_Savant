# Equipment and resource identities

[Framework v2 phase 3](framework-v2.md) extends the [local review format](active-knowledge.md#Local-review). Apply each change to a fresh export. Keep the approved release and its source checks intact.

## Add a supported class

The following fictional records illustrate the existing English equipment grammar. Include them in a complete replacement.

~~~json
[
  {
    "kind": "class",
    "id": "class:mantle",
    "name": "Mantles",
    "grammar": "equipment",
    "rareSlots": 2,
    "requires": []
  },
  {
    "kind": "base",
    "id": "base:frost-mantle",
    "category": "class:mantle",
    "name": "Frost Mantle",
    "defence": "Armour",
    "tags": ["boots"],
    "requires": []
  }
]
~~~

Use only reviewed tags. This example deliberately shares an existing tag. Reference the class ID in applicable modifier definition classes, action condition categories, strategy category and archetype slots. Tiers still need matching spawn rules. Normal items have no explicit rolls. Magic items allow one prefix and one suffix. Rare items allow two or three of each side according to rareSlots. Unrecognized grammars and other slot counts fail validation. A class has no implicit entitlement to a specialized mechanic.

Older inventories receive the existing class definitions when read. Those records appear in the export and can be retired by ID. The original signed inventory bytes stay unchanged. Both the clipboard and paste paths receive the active acquisition index. Offline callers use inspectText with active knowledge.

## Rename labels

Keep id and the canonical name unchanged. Set label on a class, base, modifier or currency. For example, set the label of the Regal Orb currency to Crown Token. Its existing metadata ID remains the action input and manual rates retain their resource ID. Old canonical names remain readable. Class labels are accepted on copied items. Gameplay references use the class ID or the immutable category key used by older records.

A display-only change produces a new review parent and snapshot. The effective rules revision and evidence directory stay the same. Use parent when approving a change and revision for evaluation. Changes to behavior or confirmed exclusions invalidate the previous rules scope. Historical item text, amounts and correction events remain intact.

## Retire by ID

Keep the row and include its ID in the review's remove list. Missing rows do not imply retirement. A confirmed removal survives a failed replacement and a rollback. Class retirement removes its bases. Costs and required dependencies disable dependent actions. Recipe alternatives are filtered individually. Preview, advice, search and return planning use the active input identities. An ordinary essence cannot promise a retired target when the corresponding tiers are absent.

Repeat the examples with the [active knowledge tests](../test/activeKnowledge.test.ts). The [desktop parity check](../test/discovery.spec.ts) compares advice for Stone Treads and Crown Token against the offline process after a reviewed removal.
