export type Line = {
  wrapped?: boolean;
  text: string;
  y: number;
  confidence: number;
};
export const units = [
  "Chaos",
  "Divine",
  "Exalted",
  "Regal",
  "Alchemy",
  "Vaal",
  "Annulment",
  "Mirror",
];
export function clean(s: string) {
  return s.trim().toUpperCase().replace(/\s+/g, " ");
}
const title = /^[A-Z][A-Z '\-]{2,48}$/;
// An explicit affix spanning two lines has one tier centred between them.
export function joinWrapped(lines: Line[], tiers: Line[]) {
  const result: Line[] = [];
  for (let i = 0; i < lines.length; i++) {
    const a = lines[i]!,
      b = lines[i + 1];
    if (b && b.y - a.y >= 18 && b.y - a.y <= 29) {
      const y = (a.y + b.y) / 2;
      const tier = tiers.find(
        (t) => Math.abs(t.y - y) <= 4 && /^[PS]\d{1,2}$/.test(t.text),
      );
      const text = clean(a.text + " " + b.text);
      if (tier && /^[A-Z+0-9-][A-Z0-9 ,.'%+\-]{3,119}$/.test(text)) {
        result.push({
          text,
          y: tier.y,
          confidence: Math.min(a.confidence, b.confidence),
          wrapped: true,
        });
        i++;
        continue;
      }
    }
    result.push(a);
  }
  return result;
}
export function listings(input: Line[], extra: string[] = []) {
  const lines = input.map((l) => ({
    ...l,
    text: clean(l.text)
      .replace(/\[(?=[A-Z])/g, "I")
      .replace(/^ITEM LEVEL: §/, "ITEM LEVEL: 8"),
  }));
  return lines.flatMap(({ text, y }, i) => {
    const level = Number(/^ITEM LEVEL:?\s*(\d{1,2})$/.exec(text)?.[1]);
    if (!level) return [];
    let header = i;
    const property =
      /^(?:(?:PHYSICAL|ELEMENTAL|CHAOS|FIRE|COLD|LIGHTNING) DAMAGE|CRITICAL HIT CHANCE|ATTACKS PER SECOND|WEAPON RANGE|RELOAD TIME|ARMOUR|EVASION RATING|ENERGY SHIELD|BLOCK CHANCE): [\d.,% +\-–]+(?: METRES)?$/;
    while (
      header > 0 &&
      i - header < 8 &&
      property.test(lines[header - 1]!.text)
    )
      header--;
    const quality = /^QUALITY(?: [({][A-Z ]+\))?: \+\d+%$/.test(
      lines[header - 1]?.text ?? "",
    )
      ? lines[header - 1]!.text
      : null;
    const start = header - (quality ? 3 : 2);
    const name = lines[start]?.text ?? "",
      base = lines[start + 1]?.text ?? "";
    let corrupted: true | null = null;
    if (
      !title.test(name) ||
      !title.test(base) ||
      y - lines[start]!.y > 125 + 30 * (i - header)
    )
      return [];
    const mods: string[] = [],
      positions: number[] = [];
    let unknown = 0,
      derived = false;
    for (let j = i + 1; j < lines.length; j++) {
      const l = lines[j]!;
      if (
        !l.wrapped &&
        !lines[j + 1]?.wrapped &&
        title.test(l.text) &&
        title.test(lines[j + 1]?.text ?? "") &&
        l.text !== "CORRUPTED" &&
        !l.text.startsWith("ALLOCATES")
      )
        break;
      if (l.text === "CORRUPTED") {
        corrupted = true;
        continue;
      }
      if (l.text.includes("ITEM LEVEL")) break;
      const ask =
        /^[~“\- ]*B[{JF/|\\][O0]\s+(\d+(?:\.\d+)?)\s+([A-Z][A-Z ]*)$/.exec(
          l.text,
        );
      if (ask) {
        const unit = [...units, ...extra].find(
          (u) => u.toUpperCase() === ask[2],
        );
        if (!unit || !Number(ask[1]) || !mods.length || l.y - y > 850) break;
        return [
          {
            quality,
            corrupted,
            name,
            base,
            level,
            y,
            end: l.y,
            mods,
            positions,
            unknown,
            amount: Number(ask[1]),
            unit,
            confidence: Math.round(
              Math.min(...lines.slice(start, i + 1).map((a) => a.confidence)),
            ),
          },
        ];
      }
      if (/TOTAL ELEMENTAL RESISTANCE|^S[A-Z]{1,3}:\s?\d/.test(l.text)) {
        derived = true;
        continue;
      }
      if (derived || /^REQUIRES/.test(l.text)) continue;
      if (
        l.wrapped ||
        /^[+\-]?\d[\d.%]* [A-Z][A-Z %',+\d\-]{2,86}$/.test(l.text) ||
        /^(?:ADDS|GAIN|CAUSES|BONDED:) [+-]?\d[\d% A-Z,+.-]+$/.test(l.text) ||
        /^ALLOCATES [A-Z ]+$/.test(l.text)
      ) {
        mods.push(l.text);
        positions.push(l.y);
      } else unknown++;
    }
    return [];
  });
}
export type Ask = ReturnType<typeof listings>[number];
export function identity(a: Ask) {
  return JSON.stringify([
    a.name,
    a.base,
    a.quality,
    a.corrupted,
    a.level,
    a.mods,
    a.amount,
    a.unit,
  ]);
}
export type Context = {
  ledger?: import("./currencyService").Ledger;
  league: string;
  patch: string;
  at: number;
  rates: {
    trusted?: boolean;
    liquidity?: number;
    expiresAt?: number;
    name: string;
    price: number;
    currency: string;
    at: number;
    source: string;
  }[];
};
export type Row = Ask & {
  tiers: (string | null)[];
  conflicts?: string[];
  verifiedPrice: boolean;
  agreement: boolean;
  age: string | null;
};
export type Search = {
  matched: number | null;
  shown: number | null;
  filters: string[];
  category: string | null;
  sort: null;
  coverage: "visible only";
  resolution: string;
};
export type Evidence = Row & {
  kind: "ask";
  version: 1;
  id: number;
  context: Context;
  search: Search;
  initialConfidence?: Classification;
  reviewed: boolean;
  reviewedAt?: number;
  seen: number;
  last: number;
  ambiguous: boolean;
};
export type CaptureView = {
  enabled: boolean;
  busy: boolean;
  status: string;
  rows: Evidence[];
};
export type CaptureCommand =
  | { enable: boolean }
  | { remove: number }
  | {
      edit: number;
      quality?: string | null;
      corrupted?: boolean | null;
      tiers?: (string | null)[];
      name: string;
      base: string;
      level: number;
      amount: number;
      unit: string;
      mods: string[];
    };

// OCR confidence concerns the transcription only. It never certifies market value.
export type Classification = {
  version: 1;
  grade: "High" | "Medium" | "Low";
  reasons: string[];
};
export function classify(row: Row): Classification {
  const reasons: string[] = [];
  if (!row.verifiedPrice)
    reasons.push("Price or currency could not be confirmed");
  if (row.confidence < 85) reasons.push("Uncertain name, base or level");
  if (row.unknown) reasons.push("Unreadable item lines");
  if (!row.agreement)
    reasons.push(
      ...(row.conflicts?.length ? row.conflicts : ["Item readings disagree"]),
    );
  const low = row.confidence < 60 && !row.verifiedPrice && !row.agreement;
  return {
    version: 1,
    grade: low ? "Low" : reasons.length ? "Medium" : "High",
    reasons,
  };
}
export function reviewState(row: Evidence) {
  const result = row.initialConfidence ?? classify(row);
  return { ...result, pending: !row.reviewed && result.grade !== "High" };
}
export function groupAsks(rows: Evidence[]) {
  const all = rows.map((r) => ({ ...r, assessment: reviewState(r) }));
  return {
    pending: all.filter((r) => r.assessment.pending),
    processed: all.filter((r) => !r.assessment.pending),
  };
}
export function description(
  row: Pick<Row, "tiers" | "mods"> &
    Partial<Pick<Row, "quality" | "corrupted">>,
) {
  return [
    row.quality,
    ...row.mods.map(
      (m, i) => i + 1 + ". " + (row.tiers[i] ? row.tiers[i] + " " : "") + m,
    ),
    row.corrupted ? "CORRUPTED" : null,
  ]
    .filter(Boolean)
    .join("\n");
}
export function parseDescription(text: string) {
  let quality: string | null = null,
    corrupted: true | null = null;
  const mods: string[] = [],
    tiers: (string | null)[] = [];
  for (const raw of text.split("\n")) {
    if (!raw.trim()) continue;
    const line = raw.trim().replace(/^\d+\.\s+/, "");
    if (line.toUpperCase() === "CORRUPTED") {
      corrupted = true;
      continue;
    }
    if (/^QUALITY\b/i.test(line)) {
      quality = line.toUpperCase();
      continue;
    }
    const tag = /^([PS]\d{1,2}|\?)(?:\s+|$)/i.exec(line);
    tiers.push(tag && tag[1] !== "?" ? tag[1]!.toUpperCase() : null);
    mods.push(line.slice(tag?.[0].length ?? 0).trim());
  }
  return { mods, tiers, quality, corrupted };
}
