import { createHash, randomUUID } from "node:crypto";
import type { parseItem } from "./parser";
import type { Summary } from "./catalogue";
import type { Observation, Stat } from "./records";

type Item = Extract<ReturnType<typeof parseItem>, { status: "Item" }>;
const hash = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
const clean = (line: string) =>
  line
    .replace(/\([-+.\d–—% ]+\)/g, "")
    .replace(/ \(implicit\)$/i, "")
    .replace(/\s+/g, " ")
    .trim();

export function discoveries(
  item: Item,
  summary: Summary,
  at: number,
  checks: import("./evidence").Evidence["checks"] = [],
) {
  const {
    category,
    name,
    level,
    base,
    rarity,
    properties,
    requirements,
    restrictions,
    league,
    patch,
  } = item;
  const scope = [category, league, patch];
  const fingerprint = hash([
    ...scope,
    item.identityName ?? name,
    rarity === "Magic" ? null : base,
    level,
    rarity,
    properties.map(clean).sort(),
    [...restrictions].sort(),
    item.mods.map((m) => clean(m.text)).sort(),
  ]);
  const rows: (Observation & { line: number })[] = [];
  const occurrences = new Map<string, number>();
  for (const [i, mod] of item.mods.entries()) {
    if (
      summary.lines[i]?.group ||
      mod.type === "Rune" ||
      checks.some((c) => c.instance === mod.instance && c.state === "Verified")
    )
      continue;
    const family =
      mod.type === "Prefix" || mod.type === "Suffix" ? null : mod.type;
    const template = clean(mod.text).replace(/\d+(?:\.\d+)?/g, "#");
    const key = "observed:1:" + hash([...scope, family, template]);
    const series = key + ":" + fingerprint + ":" + hash(mod.values);
    const index = occurrences.get(series) ?? 0;
    occurrences.set(series, index + 1);
    const id = series + ":" + index;
    rows.push({
      line: i,
      identity: fingerprint,
      kind: "observation",
      id,
      item: key,
      at,
      text: mod.text,
      values: mod.values,
      source: "inspection",
      ...(league ? { league } : {}),
      ...(patch ? { patch } : {}),
      context: {
        name,
        base,
        level,
        rarity,
        category,
        properties,
        requirements,
        restrictions,
        affix: mod.type,
        tier: mod.tier,
        evidence: mod.evidence,
      },
    });
  }
  return rows;
}

export type Notice = {
  id: string;
  state: "saving" | "saved" | "failed" | "confirmed";
  stats: (Stat & { line: number })[];
  canConfirm: boolean;
};
export function tracker(write: (rows: Observation[]) => Promise<Stat[]>) {
  let active = "";
  let confirm: (() => void) | undefined;
  function reset() {
    active = "";
    confirm = undefined;
  }
  function start(
    rows: (Observation & { line: number })[],
    notify: (notice: Notice) => void,
  ) {
    reset();
    const id = (active = randomUUID());
    async function save(distinct: boolean) {
      try {
        const stats = await write(
          distinct
            ? rows.map((row) => ({
                ...row,
                id: row.id + ":" + id,
                identity: id,
                source: "player-confirmed",
              }))
            : rows,
        );
        if (active !== id) return;
        const canConfirm = !distinct && stats.every((s) => !s.added);
        if (canConfirm)
          confirm = () => {
            void save(true);
          };
        notify({
          id,
          state: distinct ? "confirmed" : "saved",
          stats: stats.map((s, i) => ({ ...s, line: rows[i]!.line })),
          canConfirm,
        });
      } catch {
        if (active === id)
          notify({ id, state: "failed", stats: [], canConfirm: false });
      }
    }
    void save(false);
    return id;
  }
  return {
    start,
    reset,
    confirm: (id: unknown) => {
      if (active !== id || !confirm) return false;
      const run = confirm;
      confirm = undefined;
      run();
      return true;
    },
  };
}
