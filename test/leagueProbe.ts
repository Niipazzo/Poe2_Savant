import "../src/startupRelease";
import { evidenceDirectory } from "../src/releaseStore";
import { selection } from "../src/release";
import { join } from "node:path";
import { writeFileSync } from "node:fs";
import { release, resolveContext } from "../src/gameContext";
import { catalogue } from "../src/definitions";
import { loadKnowledge, hash } from "../src/knowledgeStore";
import { reference, resolvePool } from "../src/pools";
import { analyse } from "../src/catalogue";
import { parseItem } from "../src/parser";
import { guide } from "../src/strategies";
import { guidanceActions } from "../src/actionPools";
import { techniques } from "../src/techniques";
import { matchRecipes } from "../src/recipes";
import { rankNext } from "../src/nextCraft";
import { buildFit } from "../src/buildKnowledge";
import { expand, startTree } from "../src/simulation";
import { discover } from "../src/routes";
import { marketBook } from "../src/market";
import { openStorage } from "../src/storage";
import { assess } from "../src/evaluation";
import { presets } from "../src/financial";
import {
  activeKey,
  apply,
  balance,
  makeSnapshot,
  sessionRows,
  stage,
  start,
  validSession,
} from "../src/sessions";
import { route } from "./item-samples";

const home = process.cwd();
const profile = join(home, "PoE2Savant");
const active = loadKnowledge(profile, catalogue, reference, release);
const { league, patch } = release;
const policy = presets.Balanced;
function scan(text: string) {
  const item = parseItem(text);
  if (item.status !== "Item") throw Error("Scan failed");
  const scope = resolveContext(release, release, active.pool.revision, item);
  const view = {
    ...resolvePool([active.pool], item, scope),
    actions: active.actions,
    recipes: active.recipes,
    unavailable: [...active.blocked],
  };
  const guidance = guide(
    item,
    analyse(item, active.book),
    { ...scope, legalActions: guidanceActions(view) },
    false,
    active.strategy,
  );
  const decision = assess(guidance, policy, { "As-is": 50 }, {}, patch);
  return {
    scope,
    view,
    guidance,
    decision,
    snapshot: makeSnapshot(
      item,
      guidance,
      { league, patch, unit: "Ex" },
      policy,
      { decision, estimate: { price: 50, currency: "Ex", at: 1 } },
      50,
      "paste",
      {},
      false,
      [],
      scope,
    ),
  };
}

async function probe() {
  const db = await openStorage(
    join(home, "history.sqlite"),
    join(home, "worker.cjs"),
  );
  const evidence = await openStorage(
    join(evidenceDirectory(profile, active.pool.revision), "market.sqlite"),
    join(home, "worker.cjs"),
    active.pool.revision,
  );
  try {
    const at = 1797638400000;
    const ex = "Metadata/Items/Currency/CurrencyAddModToRare",
      orb = "Metadata/Items/Currency/CurrencyUpgradeMagicToRare",
      dust = "fixture:dust";
    const before = scan(route.pair),
      after = scan(route.hit);
    const oldBase = scan(route.hit.replace("Rough Greaves", "Iron Greaves"));
    const { view, scope, guidance } = before;
    const digest = "poe2:" + at + ":" + league;
    const fresh = !(await evidence.get("digest", digest));
    if (fresh)
      await evidence.save([
        {
          kind: "digest",
          id: digest,
          league,
          at,
          pairs: [
            [ex, orb, 200, 100],
            ...(active.currencies.has(dust)
              ? [[ex, dust, 300, 100] as [string, string, number, number]]
              : []),
          ],
        },
      ]);
    const market = marketBook(evidence, release, active);
    const stale = marketBook(
      { ...evidence, revision: "stale" },
      release,
      active,
    );
    for (const read of [
      () => stale.read({ league, patch, unit: "Ex" }, null),
      () => market.read({ league: "wrong", patch, unit: "Ex" }, null),
    ]) {
      if (
        await read().then(
          () => true,
          () => false,
        )
      )
        throw Error("Cross-scope market read");
    }

    if (!(await db.get("digest", digest))) {
      const original = await evidence.get("digest", digest);
      if (original) await db.save([original]);
    }
    const rate = async (id: string) =>
      (await market.convertAt({ league, at }, 1, id, ex, at))?.amount ?? null;
    const regal = await rate(orb),
      dawn = await rate(dust);
    const prices = { "Regal Orb": regal, "Dawn Dust": dawn };
    const advice = techniques(before.snapshot.item, view, {
      costs: prices,
      staleCosts: [],
      quotes: [],
      stale: false,
    });
    const config = {
      view,
      goal: "IncreasedLife",
      floor: 0,
      prices,
      uncertain: [],
      limit: 200,
    };
    const state = startTree(config);
    const tree = expand(config, state, guidance.next?.id);
    const paths = discover(config, state, 20);
    const fit = buildFit(active.builds, view, scope);
    const ranking = rankNext(view, advice, {
      scanId: 1,
      trade: 20,
      sale: 1,
      budget: 20,
      signals: [],
      block: "",
    });
    const matches = matchRecipes(view, advice);
    const prior = await db.get("craft", activeKey);
    if (!prior && active.status === "Bundled reference") {
      const saved = apply(stage(start(before.snapshot), after.snapshot), {
        op: "confirm",
        currency: "Regal Orb",
        quantity: 1,
        cost: 2,
      });
      await db.save(sessionRows(saved));
    }
    const stored = await db.get("craft", activeKey);
    if (stored?.kind !== "craft" || !validSession(stored.state))
      throw Error("Lost history");
    const oldDigest = await db.get("digest", "poe2:" + at + ":Fixture A");
    if (!oldDigest) throw Error("Lost market evidence");
    const result = {
      league,
      build: release.build,
      manifest: selection.id,
      status: active.status,
      revision: active.pool.revision,
      key: scope.key,
      regal,
      dawn,
      history: hash(JSON.stringify([stored.state, oldDigest])),
      spent: balance(stored.state).spent,
      base: !!oldBase.view.input,
      valuation: oldBase.decision.verdict,
      retained: after.decision.verdict,
      incomplete: assess(guidance, policy, {}, {}, patch).verdict,
      scan: guidance.next?.name ?? null,
      recipe: matches.find((m) => m.id === "R-OPEN-TRANS-AUG-REGAL")?.options[0]
        ?.name,
      side: matches.some((m) => m.id === "S-REGAL-SIDE"),
      recommendation: ranking.first?.row.name,
      cost: ranking.first?.row.cost,
      simulation: tree.action?.name,
      unknownOdds: tree.branches.some((b) => b.state.mass === null),
      cold: tree.branches.some((b) =>
        b.state.installed.some((t) => t.group === "ColdResistance"),
      ),
      route: paths.paths.map((p) => p.first),
      builds: fit.matches.map((m) => [m.name, m.score]),
      oldAdvice:
        advice.rows.some((r) => r.inputs.some((i) => i.id === orb)) ||
        tree.actions.some((a) => a.inputs.includes("Regal Orb")) ||
        matches.some((m) =>
          m.options.some((o) => o.inputs.some((i) => i.id === orb)),
        ) ||
        paths.paths.some((p) => p.inputs.includes("Regal Orb")),
    };
    writeFileSync(join(home, "observed.json"), JSON.stringify(result, null, 2));
  } finally {
    await evidence.close();
    await db.close();
  }
}
void probe().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
