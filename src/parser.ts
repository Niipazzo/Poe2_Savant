import type { Guidance } from "./strategies";
import type { Notice } from "./discovery";
import type { Summary } from "./catalogue";
import { supportedClasses, baseKey, type Acquisition } from "./identities";
type Modifier = {
  instance: number;
  text: string;
  type: string | null;
  tier: number | null;
  values: number[];
  evidence: string | null;
};
export function parseItem(input: string, index?: Acquisition) {
  const invalid = { status: "Invalid" } as const;
  const unsupported = { status: "Unsupported" } as const;
  if (!input.trim() || input.length > 32768 || input.includes("\0"))
    return invalid;
  const lines = input
    .trim()
    .replaceAll("\r", "")
    .split("\n")
    .map((line) => line.trim());
  const [first = "", second = "", name = "", other = ""] = lines;
  if (!first.startsWith("Item Class: "))
    return /[:：]/.test(first) && /[:：]/.test(second)
      ? ({ status: "Language" } as const)
      : invalid;
  const token = first.slice(12);
  const record = index?.classes.get(token);
  const category = record?.name ?? token;
  const rarity = second.match(/^Rarity: (.+)$/)?.[1];
  const custom = record?.states?.find((s) => s.rarity === rarity);
  const named = custom?.named ?? rarity === "Rare";
  if (!rarity || !name || name === "--------") return invalid;
  if (
    (index ? !record : !supportedClasses.has(category)) ||
    (!custom && !["Normal", "Magic", "Rare"].includes(rarity)) ||
    lines.some((l) => /^(?:Twice )?Corrupted$/.test(l))
  )
    return unsupported;
  if (
    lines[named ? 4 : 3] !== "--------" ||
    (named && (!other || other === "--------"))
  )
    return invalid;
  const levelIndex = lines.findIndex((l) => /^Item Level: \d+$/.test(l));
  const level = Number(lines[levelIndex]?.slice(12));
  if (
    !Number.isSafeInteger(level) ||
    level < 1 ||
    level > 100 ||
    lines.filter((l) => l.startsWith("Item Level:")).length !== 1
  )
    return invalid;
  const properties: string[] = [],
    requirements: string[] = [],
    restrictions: string[] = [],
    mods: Modifier[] = [];
  let base = named ? other : name;
  let header = 0;
  let awaitingStat = false;
  let evidence: string | null = null;
  let type: string | null = null;
  let tier: number | null = null;
  let hasAffix = false;
  let requires = false;
  let league: string | undefined, patch: string | undefined;
  for (const [i, line] of lines.entries()) {
    if (i < (named ? 4 : 3) || !line || i === levelIndex) continue;
    if (line.startsWith("League: ")) {
      league = line.slice(8).trim();
      continue;
    }
    if (line.startsWith("Patch: ")) {
      patch = line.slice(7).trim();
      continue;
    }
    if (line === "--------") {
      if (awaitingStat) return invalid;
      requires = false;
      evidence = null;
      type = null;
      tier = null;
      continue;
    }
    if (
      /^(Unidentified|Mirrored|Split|Unmodifiable|Fractured Item|Sanctified|Desecrated|Synthesised Item)$/.test(
        line,
      )
    ) {
      if (!restrictions.includes(line)) restrictions.push(line);
      continue;
    }
    if (/^Require(?:s|ments):/.test(line)) requires = true;
    if (requires) {
      requirements.push(line);
      continue;
    }
    if (
      category === "Quivers" &&
      line === "Can only be equipped if you are wielding a Bow."
    )
      continue;
    if (/^Note:/.test(line)) continue;
    if (
      category === "Waystones" &&
      line.startsWith("Can be used in a Map Device")
    )
      continue;
    if (line.startsWith("Grants Skill: ")) {
      properties.push(line);
      continue;
    }
    if (i < levelIndex || line.startsWith("Sockets:")) {
      properties.push(line);
      continue;
    }
    if (line.startsWith("{") && line.endsWith("}")) {
      if (awaitingStat) return invalid;
      awaitingStat = true;
      header = i;
      evidence = line;
      type =
        line.match(
          /^\{ (Prefix|Suffix|Implicit|Enchant|Rune|Fractured|Scourge)\b/,
        )?.[1] ?? null;
      const fractured = line.match(
        /^\{ Fractured (Prefix|Suffix) Modifier\b/,
      )?.[1];
      if (fractured) {
        type = fractured;
        if (!restrictions.includes("Fractured Item"))
          restrictions.push("Fractured Item");
      }
      const desecrated = line.match(
        /^\{ Desecrated (Prefix|Suffix) Modifier\b/,
      )?.[1];
      if (desecrated) {
        type = desecrated;
        if (!restrictions.includes("Desecrated"))
          restrictions.push("Desecrated");
      }
      tier = Number(line.match(/Tier: (\d+)/)?.[1]) || null;
      const affix = line.match(/"([^"]+)"/)?.[1];
      if (affix && index?.modifiers.has(affix))
        evidence = line.replace(
          '"' + affix + '"',
          () => '"' + index.modifiers.get(affix)! + '"',
        );
      if (affix && type === "Prefix" && base.startsWith(affix + " ")) {
        base = base.slice(affix.length + 1);
        hasAffix = true;
      }
      if (affix && type === "Suffix" && base.endsWith(" " + affix)) {
        base = base.slice(0, -affix.length - 1);
        hasAffix = true;
      }
      continue;
    }
    const values = Array.from(
      line.replace(/\([-+.\d–—% ]+\)/g, "").matchAll(/[+-]?\d+(?:\.\d+)?/g),
      (m) => Number(m[0]),
    );
    if (!values.every(Number.isFinite)) return invalid;
    awaitingStat = false;
    mods.push({
      instance: evidence ? header : i,
      text: line,
      type:
        type ??
        (line.endsWith("(implicit)")
          ? "Implicit"
          : line.endsWith("(rune)")
            ? "Rune"
            : null),
      tier,
      values,
      evidence,
    });
  }
  if (awaitingStat) return invalid;
  const unresolved = rarity === "Magic" && !hasAffix;
  const printed = base.replace(/^Superior /, "");
  const resolved = unresolved
    ? undefined
    : index?.bases.get(baseKey(category, printed));
  return {
    status: "Item" as const,
    itemText: input.trim(),
    ...(league ? { league } : {}),
    ...(patch ? { patch } : {}),
    category,
    rarity,
    name,
    ...(record
      ? {
          classId: record.id,
          rareSlots: record.rareSlots,
          ...(record.states ? { states: record.states } : {}),
        }
      : {}),
    ...(resolved
      ? {
          baseId: resolved.id,
          baseLabel: resolved.label,
          identityName: named ? name : name.replace(printed, resolved.name),
        }
      : {}),
    base: unresolved ? null : (resolved?.name ?? printed),
    level,
    properties,
    requirements,
    restrictions,
    mods,
  };
}
export type Inspection =
  | import("./scanPrice").TradeScan
  | import("./scanPrice").PriceResult
  | (ReturnType<typeof parseItem> & {
      pool?: import("./pools").PoolView & { preview: boolean };
      checks?: import("./evidence").Evidence["checks"];

      summary?: Summary;
      guidance?: Guidance;
      notice?: Notice;
    })
  | {
      status:
        | "Reading"
        | "Failed"
        | "Focus"
        | "Held"
        | "Blocked"
        | "Unchanged"
        | "Busy"
        | "Owner"
        | "Unverified"
        | "Replaced"
        | "NoText"
        | "NoSequence";
    };
