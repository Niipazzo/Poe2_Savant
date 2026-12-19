import "../src/startupRelease";
import { inspectionCard } from "../packages/framework";

import { join, resolve } from "node:path";
import { readFileSync } from "node:fs";
import { detectGame } from "../src/gameVersion";
import { offlineProvider } from "../src/replay";
import { selection, release } from "../src/release";
import { evidenceDirectory } from "../src/releaseStore";
import { loadKnowledge } from "../src/knowledgeStore";
import { catalogue } from "../src/definitions";
import { reference } from "../src/pools";
import { openStorage } from "../src/storage";
import { marketBook, pinItem } from "../src/market";
import { runInspection } from "../src/framework";
import { initial } from "../src/financial";
import { activeKey } from "../src/sessions";
const root = process.env.LOCALAPPDATA!,
  home = join(root, "PoE2Savant");
const game = await detectGame(join(root, "Steam"));
const active = loadKnowledge(home, catalogue, reference, game);
const revision = active.pool.revision;
const scope = {
  league: release.league,
  patch: release.patch,
  unit: "Ex",
  ...(process.env.ACCOUNT ? { accounting: process.env.ACCOUNT } : {}),
};
const text = readFileSync(0, "utf8");
const worker = resolve("dist/storage-worker.js");
const db = await openStorage(
  join(evidenceDirectory(home, revision), "knowledge.sqlite"),
  worker,
  revision,
);
const storage = await openStorage(join(home, "knowledge.sqlite"), worker);
try {
  const stored = await storage.get("craft", activeKey);
  const session = stored?.kind === "craft" ? stored.state : null;
  const market = marketBook(
    db,
    game,
    active,
    offlineProvider(root, { manifest: selection.id, revision }),
  );
  const scan = await runInspection(
    text,
    { active, game, scope },
    {
      profiles: initial,
      session,
      newScan: true,
      now: Date.now(),
      source: "paste",
      scanId: 1,
    },
    (i) => market.read(scope, pinItem(i.scan, i.item.pool)),
  );
  if (scan.status !== "Item") throw Error(scan.status);
  const { result } = scan;
  process.stdout.write(
    JSON.stringify({
      card: inspectionCard(result),
      latest: result.candidate,
      workflow: result.workflow,
      advice: result.advice,
      rollView: result.view,
      recipes: active.recipes,
      costs: result.rates.reliable,
      conversions: result.rates.conversions,
      session,
    }),
  );
} finally {
  await db.close();
  await storage.close();
}
