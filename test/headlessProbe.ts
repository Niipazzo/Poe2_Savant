import { readFileSync } from "node:fs";
import { facts, resolveKnowledge } from "../src/knowledge";
import { reference } from "../src/pools";
import { markActive } from "../src/poolTrust";
import { initial } from "../src/financial";
import {
  inspectText,
  priceInspection,
  compareRoutes,
  type PricingEvidence,
} from "../src/framework";
import type { GameVersion } from "../src/gameContext";

const { rows, status, market, text, scanId } = JSON.parse(
  readFileSync(0, "utf8"),
) as {
  rows: unknown;
  status: {
    parent: string;
    removed: string[];
    source: string;
    reuse: string;
    checked: string;
  };
  market: PricingEvidence & { game: GameVersion };
  text: string;
  scanId: number;
};
const { source, reuse, checked } = status;
const active = resolveKnowledge(
  facts.parse(rows),
  new Set(status.removed),
  { ...reference, source, reuse, checked },
  status.parent,
);
markActive(active.pool);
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
