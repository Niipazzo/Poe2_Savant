import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import type { Evidence } from "./capture";
import { normalized } from "./nextCraft";
// Bounded read-only hint. No OCR work or price inference during scans.
export function askSignals(
  file: string,
  scope: { base: string; patch: string; league: string | null },
  now: number,
) {
  if (!existsSync(file) || !scope.league || !scope.patch) return [];
  try {
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      if (db.prepare("PRAGMA user_version").get()?.user_version !== 1)
        return [];
      const lines = new Set<string>();
      for (const row of db
        .prepare("SELECT payload FROM asks ORDER BY id DESC LIMIT 200")
        .iterate()) {
        const e = JSON.parse(String(row.payload)) as Evidence;
        if (
          e.reviewed &&
          !e.ambiguous &&
          e.context.patch === scope.patch &&
          e.context.league === scope.league &&
          normalized(e.base) === normalized(scope.base) &&
          e.context.at <= now &&
          now - e.context.at < 86400000
        )
          for (const mod of e.mods) lines.add(normalized(mod));
      }
      return [...lines];
    } finally {
      db.close();
    }
  } catch {
    return [];
  }
}
import { compareAsks, type Comparison } from "./comparables";
import type { Equipment } from "./crafting";
export function localAsks(
  file: string,
  item: Equipment,
  scope: { league: string; patch: string },
  now: number,
): Comparison | undefined {
  if (!existsSync(file) || !scope.patch || !scope.league || !item.base) return;
  try {
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      if (db.prepare("PRAGMA user_version").get()?.user_version !== 1) return;
      const window = db.prepare(
        `SELECT payload FROM (SELECT payload,id FROM asks ORDER BY id DESC LIMIT 3000)
 WHERE json_valid(payload) AND lower(json_extract(payload,'$.base'))=lower(?)
 AND json_extract(payload,'$.context.league')=? AND json_extract(payload,'$.context.patch')=?
 AND json_extract(payload,'$.context.at')>? AND json_extract(payload,'$.context.at')<=? ORDER BY id DESC LIMIT 250`,
      );
      const rows = [0, 86400000].flatMap((offset) =>
        window.all(
          item.base,
          scope.league,
          scope.patch,
          now - offset - 86400000,
          now - offset,
        ),
      );
      return compareAsks(
        item,
        scope,
        rows.map((r) => JSON.parse(String(r.payload)) as Evidence),
        now,
      );
    } finally {
      db.close();
    }
  } catch {
    return;
  }
}
