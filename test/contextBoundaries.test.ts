import { readFileSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";
import { gameContext, release, type ContextSource } from "../src/gameContext";
import { guide } from "../src/strategies";
import { analyse } from "../src/catalogue";
import { catalogue } from "../src/definitions";
import { route } from "./item-samples";
import { parseItem } from "../src/parser";
import { assess } from "../src/evaluation";
import { presets } from "../src/financial";

const rawProvider =
  /\b(?:market_pair|volume_traded|next_change_id|StateFlags|appid|buildid|TradePair|DatabaseSync)\b|from ["'](?:node:|\.\/(?:gameVersion|exchange|storage|market)["'])/i;
const selectsRules =
  /\.(?:patch|league|build|revision)\s*[!=]==|\b(?:scopeError|resolveContext|gameContext|ruleScope|selectPool|detectGame|assessMarket)\s*\(|\.(?:name|group|id|category)\s*===\s*["'][A-Z]|\bstep\s*===\s*["']|Patch [0-9]+\.[0-9]+/;
it("keeps provider payloads out of domain contracts", () => {
  expect(rawProvider.test("type Payload = {market_pair:string[]}")).toBe(true);
  for (const file of [
    "gameContext",
    "marketEvidence",
    "evaluation",
    "crafting",
    "strategies",
  ]) {
    expect(readFileSync("src/" + file + ".ts", "utf8"), file).not.toMatch(
      rawProvider,
    );
  }
});
it("prevents presentation from selecting game rules", () => {
  expect(selectsRules.test('if (row.name === "Regal Orb")')).toBe(true);
  expect(selectsRules.test('if (item.patch === "1.0")')).toBe(true);
  for (const dir of ["apps/desktop/renderer", "packages/ui"])
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".tsx"))) {
      expect(readFileSync(dir + "/" + file, "utf8"), file).not.toMatch(
        selectsRules,
      );
    }
});
it("accepts replacement sources and withholds actions when their scope changes", async () => {
  const item = parseItem(route.pair);
  if (item.status !== "Item") throw Error("fixture");
  const source: ContextSource = {
    detect: () => Promise.resolve(release),
    select: ({ league, patch }) => ({
      kind: "knowledge",
      id: "verified",
      league,
      patch,
    }),
  };
  const game = await source.detect();
  expect(
    guide(
      item,
      analyse(item, catalogue),
      gameContext(source, game, release, item),
    ).next?.id,
  ).toBe("regal");
  source.select = () => ({
    ...release,
    kind: "knowledge",
    id: "verified",
    league: "other",
  });
  const ctx = gameContext(source, game, release, item);
  const result = guide(item, analyse(item, catalogue), ctx);
  expect(result.next).toBeNull();
  expect(result.actions.every((a) => a.reason === ctx.error)).toBe(true);
  expect(
    assess(result, presets.Balanced, { "As-is": 100 }, {}, release.patch),
  ).toMatchObject({ verdict: "Manual Review", reason: ctx.error });
});
