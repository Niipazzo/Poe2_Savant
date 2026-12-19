import "../src/startupRelease";
import { join } from "node:path";
import { catalogue } from "../src/definitions";
import { readFileSync } from "node:fs";
import { loadKnowledge } from "../src/knowledgeStore";
import { reference } from "../src/pools";

import { initial } from "../src/financial";
import {
  inspectText,
  priceInspection,
  compareRoutes,
  type PricingEvidence,
} from "../src/framework";
import type { GameVersion } from "../src/gameContext";

const { market, text, scanId } = JSON.parse(readFileSync(0, "utf8")) as {
  market: PricingEvidence & { game: GameVersion };
  text: string;
  scanId: number;
};
const active = loadKnowledge(
  join(process.cwd(), "PoE2Savant"),
  catalogue,
  reference,
  market.game,
);
const parsed = inspectText(text, {
  active,
  game: market.game,
  scope: market.scope,
});
if (parsed.status !== "Item") throw Error(parsed.status);
const result = priceInspection(parsed.inspection, {
  market,
  profiles: initial,
  session: null,
  newScan: true,
  now: Date.now(),
  source: "paste",
  scanId,
  pinnedMatches: false,
});
process.stdout.write(
  JSON.stringify({
    routes: compareRoutes(result),
    advice: result.advice,
    excluded: result.view.unavailable,
    report: result.report,
    decision: result.candidate.decision,
  }),
);
