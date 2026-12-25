import { isReconciled, ranks } from "./reconciliation";
import { slots } from "./identities";
import { reviewedSource, isActivated } from "./poolTrust";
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
  instance?: number;
  name: string;
  state: "Learned" | "Verified" | "Pending" | "Conflict";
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
  facts?: import("./reconciliation").ObservedFact[];
  trustedScan?: boolean;
  previous?: { revision: string; checks: Check[] }[];
};
const hash = (x: unknown) =>
  createHash("sha256").update(JSON.stringify(x)).digest("hex");
function reviewed(book: Pool) {
  return isReconciled(book) || isActivated(book) || reviewedSource(book);
}
function invalidRange(lines: Item["mods"]) {
  for (const line of lines)
    for (const match of line.text.matchAll(
      /([+-]?\d+(?:\.\d+)?)\(([+-]?\d+(?:\.\d+)?)[–—-]([+-]?\d+(?:\.\d+)?)\)/g,
    )) {
      const value = Number(match[1]),
        a = Number(match[2]),
        b = Number(match[3]);
      if (value < Math.min(a, b) || value > Math.max(a, b)) return true;
    }
  return false;
}
export function evidenceId(text: string, scope: Scope) {
  return (
    "evidence:1:" +
    hash([
      text.replaceAll("\r", ""),
      { patch: scope.patch, league: scope.league },
    ])
  );
}
export function evaluateEvidence(
  item: Item,
  scope: Scope,
  books: Pool[],
  trustedScan = false,
  journalScope?: Scope,
) {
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
      instance: first.instance,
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
      !/^\{ (?:Desecrated )?(Prefix|Suffix) Modifier /.test(
        first.evidence ?? "",
      ) ||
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
    if (t.local)
      c.source = "Game observation · " + t.local.observations[0]!.scan;
    if (t.local?.status === "Conflicting") {
      c.state = "Conflict";
      c.reason = "Contradictory game observations";
      continue;
    }
    if (!exact.length) {
      c.state = "Conflict";
      c.reason = "Unexpected roll or lines · expected " + t.lines.join(" / ");
      continue;
    }
    const rank =
      t.local?.observations[0]?.tier ??
      (item.category === "Boots" &&
      book.patch === reference.patch &&
      reviewed(book)
        ? ranks.get(name)
        : undefined);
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
    if (!reviewed(book)) {
      c.reason = "Unreviewed reference";
      continue;
    }
    if (invalidRange(lines)) {
      c.state = "Conflict";
      c.reason = "Roll outside displayed range";
      continue;
    }
    c.state = "Verified";
    c.reason =
      (t.local
        ? "Game observation and roll match · "
        : "PoB definition and roll match · ") +
      (first.tier === null
        ? "Rank not supplied"
        : rank
          ? "T" + rank + " confirmed"
          : "T" + first.tier + " observed");
  }
  const max = item.rarity === "Magic" ? 1 : slots(item);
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
  if (trustedScan && !mismatch && league && patch) {
    const grouped = [...instances.values()];
    checks.forEach((c, i) => {
      const lines = grouped[i]!,
        first = lines[0]!;
      if (
        c.state !== "Pending" ||
        !first.tier ||
        !first.evidence?.match(
          /^\{ (?:Desecrated )?(?:Prefix|Suffix) Modifier "[^"]+" /,
        ) ||
        !item.base
      )
        return;
      if (invalidRange(lines)) {
        c.state = "Conflict";
        c.reason = "Roll outside displayed range";
        return;
      }
      c.state = "Learned";
      c.reason =
        "Accepted game observation · T" + first.tier + " · " + c.reason;
    });
  }
  const revision = book?.revision ?? "none";
  const context = {
    patch: journalScope?.patch ?? (scope.patch || patch),
    league: journalScope?.league ?? (scope.league || league),
  };
  const id = evidenceId(item.itemText, context);
  return {
    id,
    ...(trustedScan ? { trustedScan: true } : {}),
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
  "save" | "find" | "get" | "page" | "recheck"
>;
const classification = "ModifierEvidence";
export function record(row: Evidence): Knowledge {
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
export function decode(row: Knowledge | undefined) {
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
// SQLite reconstructs instances from line positions, not the parser's temporary ids.
function withoutInstance(key: string, value: unknown) {
  return key === "instance" ? undefined : value;
}
export function revised(row: Evidence, report: Report) {
  if (
    row.trustedScan === report.trustedScan &&
    row.revision === report.revision &&
    JSON.stringify(row.checks, withoutInstance) ===
      JSON.stringify(report.checks, withoutInstance)
  )
    return row;
  return {
    ...row,
    ...(report.trustedScan ? { trustedScan: true } : {}),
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
    replayPending: (
      scope: Scope,
      evaluate: (text: string) => Report | undefined,
      stopped: () => boolean,
    ) =>
      serial(async () => {
        // Walk from oldest to newest so removing resolved rows cannot shift an unread page.
        const first = await db.page("Pending", 0);
        const size = first.items.length;
        if (!size) return;
        for (
          let offset =
            Math.floor(((first.counts.Pending ?? size) - 1) / size) * size;
          offset >= 0 && !stopped();
          offset -= size
        ) {
          const { items } = offset ? await db.page("Pending", offset) : first;
          const batch: Knowledge[] = [];
          for (const raw of items) {
            const row = decode(raw);
            if (
              row.scope.patch !== scope.patch ||
              row.scope.league !== scope.league
            )
              continue;
            const report = evaluate(row.text);
            if (
              !report ||
              report.id !== row.id ||
              !report.checks.length ||
              report.revision === "none" ||
              (row.trustedScan && !report.trustedScan)
            )
              continue;
            const next = revised(row, report);
            if (next !== row) batch.push(record(next));
          }
          if (batch.length && !stopped()) await db.save(batch);
        }
      }),
    recheck: async (active: Pool[], stopped: () => boolean) => {
      for (const book of active) {
        if (
          book.league !== null ||
          active.filter((b) => b.patch === book.patch).length !== 1
        )
          continue;
        while (!stopped()) {
          const more = await serial(async () => {
            if (stopped()) return false;
            const batch = await db.recheck(book.patch, book.revision);
            const next: Knowledge[] = [];
            for (const raw of batch) {
              const row = decode(raw),
                item = parseItem(row.text);
              if (item.status !== "Item" || !row.trustedScan) continue;
              const report = evaluateEvidence(item, row.scope, active, true);
              if (report.id !== row.id || report.revision !== book.revision)
                continue;
              next.push(record(revised(row, report)));
            }
            if (next.length && !stopped()) await db.save(next);
            return next.length === 12;
          });
          if (!more) break;
          await new Promise((resolve) => setTimeout(resolve, 30));
        }
      }
    },
    save: (report: Report) =>
      serial(async () => {
        if (!report.checks.length) return;
        const prior = await db.get("modifier", report.id);
        if (prior) {
          const row = decode(prior);
          if (row.trustedScan && !report.trustedScan) return;
          const next = revised(row, report);
          if (next !== row) await db.save([record(next)]);
          return;
        }
        await db.save([record({ ...report, at: Date.now(), notes: [] })]);
      }),
    page: (mode: string, offset: number) =>
      serial(async () => {
        const page = await db.page(mode, offset);
        return { counts: page.counts, items: page.items.map(decode) };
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
        const report = evaluateEvidence(
          item,
          row.scope,
          books(),
          row.trustedScan,
        );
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
