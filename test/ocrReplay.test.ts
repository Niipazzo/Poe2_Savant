import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { listings, type Line } from "../src/capture";

const dir = process.env.SAVANT_OCR_CASES;
if (dir) {
  for (const file of readdirSync(dir).filter((name) =>
    name.endsWith(".json"),
  )) {
    it("replays market text " + file, () => {
      const data = JSON.parse(readFileSync(join(dir, file), "utf8")) as {
        lines: Line[];
        amounts: number[];
        unit: string;
      };
      expect(listings(data.lines).map((r) => [r.amount, r.unit])).toEqual(
        data.amounts.map((a) => [a, data.unit]),
      );
    });
  }
} else
  it.skip("optional private OCR replay requires SAVANT_OCR_CASES", () => {});
