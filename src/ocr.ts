import { PNG } from "pngjs";
import { createWorker, PSM } from "tesseract.js";
import {
  joinWrapped,
  clean,
  listings,
  type Line,
  type Row,
  type Search,
} from "./capture";
import { join } from "node:path";
export type Frame = { width: number; height: number; data: Uint8Array };
type Box = [number, number, number, number];
// Coordinates relative to the 16:9 market layout. Input is top-down BGRA.
function crop(
  frame: Frame,
  [x, y, w, h]: Box,
  threshold: number,
  scale: number,
) {
  // Keep the calibrated 1440p grid. Sample pixel centres on other scales.
  const offset = Math.abs(frame.height - 1440) <= 1 ? 0 : 0.5;
  const out = new PNG({ width: w * scale, height: h * scale });
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const at =
        (Math.floor(((y + j + offset) * frame.height) / 1440) * frame.width +
          Math.floor(((x + i + offset) * frame.width) / 2560)) *
        4;
      const v = Math.max(
        frame.data[at] ?? 0,
        frame.data[at + 1] ?? 0,
        frame.data[at + 2] ?? 0,
      );
      const c =
        threshold === 0
          ? (255 - v) * 16843008 + 255
          : v > threshold
            ? 255
            : 0xffffffff;
      for (let b = 0; b < scale; b++)
        for (let a = 0; a < scale; a++)
          out.data.writeUInt32BE(
            c,
            4 * ((j * scale + b) * out.width + i * scale + a),
          );
    }
  return PNG.sync.write(out);
}
export async function recognise(frame: Frame, units: string[] = []) {
  const w = await createWorker("eng", 1, {
    langPath: join(require.resolve("@tesseract.js-data/eng"), "..", "4.0.0"),
    cacheMethod: "none",
    errorHandler: () => {},
  });
  try {
    async function read(
      box: Box,
      threshold = 115,
      scale = 2,
      single = false,
    ): Promise<Line[]> {
      await w.setParameters({
        tessedit_pageseg_mode: single ? PSM.SINGLE_LINE : PSM.SINGLE_BLOCK,
      });
      const { data } = await w.recognize(
        crop(frame, box, threshold, scale),
        {},
        { blocks: true },
      );
      return (data.blocks ?? []).flatMap((b) =>
        b.paragraphs.flatMap((p) =>
          p.lines.map((l) => ({
            text: clean(l.text),
            y: Math.round(box[1] + (l.bbox.y0 + l.bbox.y1) / (2 * scale)),
            confidence: l.confidence,
          })),
        ),
      );
    }
    async function line(box: Box, threshold = 115) {
      return (await read(box, threshold, 3, true))[0]?.text ?? "";
    }
    const header = await line([1540, 19, 370, 42]);

    const counts = /SHOWING\s+(\d+) RESULTS\s*[(]?(\d+) MATCHED/.exec(
      await line([1540, 74, 370, 34], 85),
    );
    // All checks use the same frame. Text contrast varies with display settings.
    if (!header.includes("SEARCH RESULTS") && !counts) {
      const alternate = await line([1500, 10, 450, 54], 0);
      if (!alternate.replace(/\s/g, "").includes("SEARCHRESULTS"))
        throw Error("layout");
    }
    const filters = [
      ...(await read([55, 232, 759, 362])),
      ...(await read([55, 594, 759, 456])),
    ]
      .map((l) =>
        l.text
          .replace(/^EIGHTED SUM/, "WEIGHTED SUM")
          .replace(/ENERGY SRIELD/g, "ENERGY SHIELD"),
      )
      .filter(
        (s) =>
          /^[A-Z +%#0-9.:-]{4,90}$/.test(s) &&
          /^(WEIGHTED SUM|EXPLICIT |PSEUDO |IMPLICIT |ENCHANT |RUNE |AND |COUNT |NOT |IF )/.test(
            s,
          ) &&
          /\d/.test(s) &&
          !/#\d{4}/.test(s),
      );
    const category = (await line([60, 277, 153, 34])).includes("ITEM CATEGORY")
      ? await line([255, 278, 139, 32])
      : "";
    const search: Search = {
      category: /^[A-Z ]{3,24}$/.test(category) ? category : null,
      shown: Number(counts?.[1]) || null,
      matched: Number(counts?.[2]) || null,
      filters,
      sort: null,
      coverage: "visible only",
      resolution: frame.width + "×" + frame.height,
    };
    const box: Box = [1395, 116, 622, 1295];
    const marks = (await read([1315, 116, 32, 1295], 130, 3)).map((l) => ({
      ...l,
      text: l.text.replace(/^[5$](?=\d$)/, "S"),
    }));
    const items = listings(joinWrapped(await read(box, 0), marks), units);
    const other = listings(joinWrapped(await read(box, 95, 2), marks), units);
    const check = joinWrapped(await read(box, 75, 3), marks);
    const rows: Row[] = [];
    for (const item of items) {
      const match = other.find((o) => Math.abs(o.y - item.y) < 6);
      const conflicts: string[] = [];
      if (!match) conflicts.push("Second item reading missing");
      else {
        if (
          match.name !== item.name ||
          match.level !== item.level ||
          match.base !== item.base
        )
          conflicts.push("Check name, base and level");
        if (
          match.quality !== item.quality ||
          match.corrupted !== item.corrupted
        )
          conflicts.push("Check quality and corruption");
        if (match.mods.length !== item.mods.length)
          conflicts.push("Check modifier count");
      }
      const disputed: number[] = [];
      let agreement =
        !!match &&
        match.name === item.name &&
        match.quality === item.quality &&
        match.corrupted === item.corrupted &&
        match.base === item.base &&
        match.level === item.level &&
        !match.unknown &&
        !item.unknown &&
        JSON.stringify(match.mods) === JSON.stringify(item.mods);
      if (
        match &&
        match.confidence > item.confidence &&
        match.base === item.base &&
        match.level === item.level
      )
        item.name = match.name;
      item.mods = item.mods.map((mod, i) => {
        const alt = check.find((l) => Math.abs(l.y - item.positions[i]!) < 6);
        if (alt?.text !== mod) agreement = false;
        if (alt?.text !== mod || (match && match.mods[i] !== mod))
          disputed.push(i + 1);
        return alt &&
          alt.text.length < mod.length &&
          alt.confidence >= 85 &&
          alt.text.replace(/\d+/g, "#") === mod.replace(/\d+/g, "#")
          ? alt.text
          : mod;
      });
      const tiers = (
        await read([1315, item.y + 20, 32, item.end - item.y - 26], 130, 3)
      ).map((l) => ({ ...l, text: l.text.replace(/^[5$](?=\d$)/, "S") }));
      // Restrict recognition to the price band, above fee and seller fields.
      const price = (
        await read([2195, item.y + (item.quality ? -3 : 5), 221, 117], 139, 2)
      )
        .map((l) => ({ ...l, text: l.text.replace(/\s+/g, "") }))
        .find((l) => /^\d+X/.test(l.text));
      const verifiedPrice =
        !!price &&
        price.text.startsWith(item.amount + "X") &&
        price.text.includes(item.unit.toUpperCase()) &&
        match?.amount === item.amount &&
        match.unit === item.unit;
      const age =
        price && price.y < 1270
          ? (/^LISTED (\d+ (?:MINUTE|HOUR|DAY|SECOND|WEEK)S?) AGO$/.exec(
              await line([2195, price.y + 102, 226, 26], 86),
            )?.[1] ?? null)
          : null;
      rows.push({
        ...item,
        age,
        conflicts: disputed.length
          ? [...conflicts, "Check modifier lines " + disputed.join(", ")]
          : conflicts,
        verifiedPrice,
        agreement,
        tiers: item.positions.map(
          (y) =>
            tiers.find(
              (l) => Math.abs(l.y - y) < 7 && /^[PS]\d{1,2}$/.test(l.text),
            )?.text ?? null,
        ),
      });
    }
    return { rows, search };
  } finally {
    await w.terminate();
  }
}
