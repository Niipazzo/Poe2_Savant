import { createHash } from "node:crypto";
import { parseItem } from "./parser";
import {
  allowed,
  fits,
  reference,
  selectPool,
  type Pool,
  type Tier,
} from "./pools";
import type { openStorage } from "./storage";
import type { Knowledge } from "./records";
type Item = Extract<ReturnType<typeof parseItem>, { status: "Item" }>;
type Scope = { league: string; patch: string };
type Check = {
  name: string;
  state: "Verified" | "Pending" | "Conflict";
  reason: string;
  source?: string;
  definition?: string;
};
export type Evidence = {
  id: string;
  name: string;
  text: string;
  scope: Scope;
  revision: string;
  checks: Check[];
  at: number;
  notes: string[];
  previous?: { revision: string; checks: Check[] }[];
};
const hash = (x: unknown) =>
  createHash("sha256").update(JSON.stringify(x)).digest("hex");
// Explicit advanced headers from the reviewed Blood Span and Gazelle's sandals examples.
// Never infer a displayed rank from the source identifier or the number of eligible tiers.
const ranks = new Map([
  ["Cheetah's", 2],
  ["Gazelle's", 3],
  ["of the Walrus", 4],
]);
function reviewed(book: Pool, t: Tier) {
  const trusted = reference.mods.find(
    (m) =>
      m.name === t.name &&
      m.group === t.group &&
      m.side === t.side &&
      m.level === t.level &&
      JSON.stringify(m.lines) === JSON.stringify(t.lines) &&
      JSON.stringify(m.bounds) === JSON.stringify(t.bounds),
  );
  const revision = book.revision;
  const pins = [
    "732031fad4a21147c6f15c3d18cb553a32c1d537",
    "d6633d6424df8b22258f37c9746130f0bc0a9ed8",
  ];
  return (
    trusted &&
    book.patch === reference.patch &&
    book.league === null &&
    book.checked &&
    book.reuse &&
    ((book.revision === reference.revision &&
      book.source === reference.source) ||
      (pins.includes(revision) &&
        book.source ===
          "https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/" +
            revision +
            "/src/Data"))
  );
}
export function evaluateEvidence(item: Item, scope: Scope, books: Pool[]) {
  const patch = item.patch || scope.patch,
    league = item.league || scope.league;
  const mismatch =
    (item.patch && scope.patch && item.patch !== scope.patch) ||
    (item.league && scope.league && item.league !== scope.league);
  const book = mismatch ? undefined : selectPool(books, { patch, league });
  const bases =
    book?.bases.filter(
      (b) => b.category === item.category && b.name === item.base,
    ) ?? [];
  const tags = new Set(bases[0]?.tags);
  const instances = new Map<number, Item["mods"]>();
  for (const m of item.mods) {
    if (["Implicit", "Enchant", "Rune"].includes(m.type ?? "")) continue;
    const lines = instances.get(m.instance) ?? [];
    lines.push(m);
    instances.set(m.instance, lines);
  }
  const checks: Check[] = [];
  const matched = new Map<Check, Tier>();
  for (const lines of instances.values()) {
    const first = lines[0]!;
    const name = first.evidence?.match(/"([^"]+)"/)?.[1];
    const c: Check = {
      name: name ?? first.text,
      state: "Pending",
      reason: "Need a named advanced modifier",
    };
    checks.push(c);
    if (!book) {
      c.reason = mismatch
        ? "Item and market scope disagree"
        : !patch || !league
          ? "Set patch and league, then rescan"
          : "No compatible reference";
      continue;
    }
    c.source = book.source;
    if (
      new Set(bases.map((b) => JSON.stringify([...b.tags].sort()))).size !== 1
    ) {
      c.reason = "Unknown or ambiguous base";
      continue;
    }
    if (!name) continue;
    if (
      !/^\{ (Prefix|Suffix) Modifier /.test(first.evidence ?? "") ||
      item.restrictions.some((r) => r !== "Desecrated")
    ) {
      c.reason = "Special modifier or restricted item";
      continue;
    }
    const named = book.mods.filter(
      (t) => t.name === name && t.side === first.type,
    );
    if (!named.length) {
      c.reason = "No matching definition";
      continue;
    }
    const exact = named.filter((t) => fits(t, lines));
    const candidates = exact.length ? exact : named;
    const eligible = candidates.filter((t) => allowed(t, tags));
    const t =
      eligible.length === 1
        ? eligible[0]
        : candidates.length === 1
          ? candidates[0]
          : undefined;
    if (!t) {
      c.reason = "Ambiguous definition";
      continue;
    }
    matched.set(c, t);
    c.definition = t.id;
    if (!exact.length) {
      c.state = "Conflict";
      c.reason = "Unexpected roll or lines · expected " + t.lines.join(" / ");
      continue;
    }
    const rank =
      item.category === "Boots" && reviewed(book, t)
        ? ranks.get(name)
        : undefined;
    if (rank && first.tier !== null && rank !== first.tier) {
      c.state = "Conflict";
      c.reason = "Expected T" + rank + " · observed T" + first.tier;
      continue;
    }
    if (t.level > item.level) {
      c.state = "Conflict";
      c.reason = "Requires item level " + t.level;
      continue;
    }
    if (!rank || first.tier === null) {
      c.reason = "No reviewed tier match";
      continue;
    }
    c.state = "Verified";
    c.reason = "Reviewed boots definition · T" + rank;
  }
  const max = item.rarity === "Magic" ? 1 : item.category === "Jewels" ? 2 : 3;
  for (const [c, t] of matched) {
    const others = [...matched]
      .filter(([other]) => other !== c)
      .map(([, other]) => other);
    const all = new Set([...tags, ...others.flatMap((o) => o.adds)]);
    if (others.some((o) => o.group === t.group)) {
      c.state = "Conflict";
      c.reason = "Incompatible modifier combination";
    } else if (!allowed(t, all)) {
      c.state = "Conflict";
      c.reason = "Ineligible base or modifier tags";
    }
  }
  const sides = [...instances.values()].map((lines) => lines[0]!.type);
  for (const side of ["Prefix", "Suffix"]) {
    if (sides.filter((s) => s === side).length <= max) continue;
    checks.forEach((c, i) => {
      if (sides[i] === side) {
        c.state = "Conflict";
        c.reason = "Too many " + side.toLowerCase() + " modifiers";
      }
    });
  }
  const revision = book?.revision ?? "none";
  const context = {
    patch: scope.patch || patch,
    league: scope.league || league,
  };
  const id =
    "evidence:1:" + hash([item.itemText.replaceAll("\r", ""), context]);
  return {
    id,
    name: item.name,
    text: item.itemText,
    scope: context,
    revision,
    checks,
  };
}
type Report = ReturnType<typeof evaluateEvidence>;
type Store = Pick<
  Awaited<ReturnType<typeof openStorage>>,
  "save" | "find" | "get"
>;
const classification = "ModifierEvidence";
function record(row: Evidence): Knowledge {
  return {
    kind: "modifier",
    id: row.id,
    classification,
    verified:
      row.checks.length > 0 && row.checks.every((c) => c.state === "Verified"),
    metadata: { payload: JSON.stringify(row) },
    source: "inspection",
  };
}
function decode(row: Knowledge | undefined) {
  if (
    row?.kind !== "modifier" ||
    row.classification !== classification ||
    typeof row.metadata.payload !== "string"
  )
    throw Error("Evidence unavailable");
  const parsed = JSON.parse(row.metadata.payload) as Evidence;
  if (
    parsed.id !== row.id ||
    typeof parsed.text !== "string" ||
    !Array.isArray(parsed.notes) ||
    !Array.isArray(parsed.checks)
  )
    throw Error("Invalid evidence");
  return parsed;
}
function revised(row: Evidence, report: Report) {
  if (
    row.revision === report.revision &&
    JSON.stringify(row.checks) === JSON.stringify(report.checks)
  )
    return row;
  return {
    ...row,
    checks: report.checks,
    revision: report.revision,
    previous: [
      ...(row.previous ?? []),
      { revision: row.revision, checks: row.checks },
    ],
  };
}
export function evidenceJournal(db: Store, books: () => Pool[]) {
  let tail = Promise.resolve();
  function serial<T>(fn: () => Promise<T>) {
    const result = tail.then(fn);
    tail = result.then(
      () => {},
      () => {},
    );
    return result;
  }
  return {
    flush: () => tail,
    save: (report: Report) =>
      serial(async () => {
        if (!report.checks.length) return;
        const prior = await db.get("modifier", report.id);
        if (prior) {
          const row = decode(prior);
          const next = revised(row, report);
          if (next !== row) await db.save([record(next)]);
          return;
        }
        await db.save([record({ ...report, at: Date.now(), notes: [] })]);
      }),
    list: () =>
      serial(async () =>
        (await db.find("modifier", classification))
          .map(decode)
          .sort((a, b) => b.at - a.at),
      ),
    review: (id: string, note: string) =>
      serial(async () => {
        const row = decode(await db.get("modifier", id));
        const item = parseItem(row.text);
        if (item.status !== "Item" || note.length > 1000 || note.includes("\0"))
          throw Error("Invalid review");
        const report = evaluateEvidence(item, row.scope, books());
        if (report.id !== id) throw Error("Evidence mismatch");
        const notes = [...row.notes];
        const message =
          new Date().toISOString() +
          " · " +
          report.revision +
          " · " +
          report.checks.map((c) => c.state).join(", ");
        notes.push(message + (note.trim() ? " · " + note.trim() : ""));
        await db.save([record({ ...revised(row, report), notes })]);
        return report;
      }),
  };
}
