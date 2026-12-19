import { it, expect } from "vitest";
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { accepts, release } from "../src/gameContext";
import { facts } from "../src/knowledge";
import { buildSamples } from "./buildSamples";

it("transitions offline between two leagues on one unchanged executable @smoke", async () => {
  const home = mkdtempSync(join(tmpdir(), "savant-transition-"));
  const file = (id: string) => join(home, "knowledge-" + id + ".json");
  const hash = (body: string | Buffer) =>
    createHash("sha256").update(body).digest("hex");
  const exe = createRequire(import.meta.url)("electron") as string;
  const main = join(home, "main.cjs"),
    worker = join(home, "worker.cjs");
  const identity = () => [exe, main, worker].map((p) => hash(readFileSync(p)));
  const status = () =>
    JSON.parse(readFileSync(file("status"), "utf8")) as {
      parent: string;
      snapshot: string;
    };
  const inventory = () =>
    facts.parse(JSON.parse(readFileSync(file("export"), "utf8")));
  function approve(change: object) {
    const review = JSON.stringify({
      build: release.build,
      patch: release.patch,
      parent: status().parent,
      source: "https://example.org/offline",
      checked: "2026-12-19",
      verified: true,
      permission: "private-local",
      remove: [],
      ...change,
    });
    writeFileSync(file("review"), review);
    writeFileSync(file("approval"), hash(review));
  }
  function replace(rows: unknown, remove: string[] = []) {
    const body = JSON.stringify(rows);
    writeFileSync(file("replacement"), body);
    approve({
      replacement: hash(body),
      remove: remove.map((id) => ({ id, reason: "removed" })),
    });
  }
  try {
    // The synthetic league source exists only in this test build.
    const opts = {
      bundle: true,
      platform: "node" as const,
      format: "cjs" as const,
    };
    await build({
      ...opts,
      entryPoints: ["src/storage-worker.ts"],
      outfile: worker,
    });
    await build({
      ...opts,
      entryPoints: ["test/leagueProbe.ts"],
      outfile: main,
      plugins: [
        {
          name: "synthetic-scope",
          setup(b) {
            b.onLoad({ filter: /[\\/]release[.]ts$/ }, () => ({
              contents:
                'export const release=JSON.parse(require("node:fs").readFileSync("league.json","utf8"))',
            }));
          },
        },
      ],
    });
    const binary = identity();
    function run(league: string) {
      writeFileSync(
        join(home, "league.json"),
        JSON.stringify({ ...release, league }),
      );
      execFileSync(exe, [main], {
        cwd: home,
        env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", LOCALAPPDATA: home },
        timeout: 15000,
        windowsHide: true,
      });
      expect(identity()).toEqual(binary);
      return {
        ...(JSON.parse(readFileSync(join(home, "observed.json"), "utf8")) as {
          key: string;
          revision: string;
          history: string;
          status: string;
          route: string[];
        }),
        snapshot: status().snapshot,
      };
    }
    writeFileSync(file("export-request"), "");
    run("Fixture A");
    const first = inventory();
    for (const r of first)
      if (r.kind === "modifier" && r.tier?.group === "ColdResistance")
        r.tier.weight = { kind: "confirmed", value: 10 };
    replace([
      ...first,
      ...buildSamples().map((r) => ({ ...r, league: "Fixture A" })),
    ]);
    const a = run("Fixture A");
    const rows = inventory();
    for (const r of rows) {
      if (
        r.kind === "archetype" ||
        r.kind === "interaction" ||
        r.kind === "build"
      )
        r.league = "Fixture B";
      if (r.kind === "build")
        r.viability =
          r.id === "build:plain"
            ? { state: "ignored" }
            : { state: "nerfed", factor: 0.5 };
      if (r.kind === "modifier" && r.tier?.group === "ColdResistance")
        r.tier.weight = { kind: "confirmed", value: 0 };
      if (r.kind === "strategy")
        for (const rule of r.rules)
          if (rule.action === "action:regal") rule.action = "action:dawn";
      if (r.kind === "recipe" && r.id === "recipe:R-OPEN-TRANS-AUG-REGAL") {
        r.revision++;
        r.title = "Dawn upgrade";
        r.steps[2]!.alternatives = [{ action: "action:dawn", inputs: [] }];
        r.steps[2]!.instruction = "Use Dawn Dust";
      }
    }
    rows.push(
      { kind: "currency", id: "fixture:dust", name: "Dawn Dust", requires: [] },
      {
        kind: "action",
        id: "action:dawn",
        requires: [],
        name: "Dawn Rite",
        from: "Magic",
        conditions: { categories: ["Boots"], tags: ["boots"], level: 1 },
        costs: ["fixture:dust"],
        effects: [
          { op: "rarity", value: "Rare" },
          { op: "add", value: 0 },
        ],
      },
    );
    replace(rows.slice(1), [
      "Metadata/Items/Currency/CurrencyUpgradeMagicToRare",
      "base:Boots:Iron Greaves",
    ]);
    const interrupted = run("Fixture A");
    replace(rows);
    const b = run("Fixture B");
    const restarted = run("Fixture B");
    replace(rows.slice(1));
    const failed = run("Fixture B");
    approve({ rollback: a.snapshot });
    const rollback = run("Fixture B");
    const alternate = structuredClone(rows);
    const action = alternate.find((r) => r.id === "action:dawn");
    if (action?.kind !== "action") throw Error("Missing action");
    action.name = "Dawn revision";
    replace(alternate);
    const changed = run("Fixture B");
    expect(changed).toMatchObject({
      status: "Activated",
      scan: "Dawn revision",
      history: a.history,
      oldAdvice: false,
    });
    expect(changed.snapshot).not.toBe(b.snapshot);
    approve({ rollback: b.snapshot });
    const restored = run("Fixture B");
    const expectedA = {
      league: "Fixture A",
      status: "Activated",
      regal: 2,
      dawn: null,
      base: true,
      valuation: "Sell",
      scan: "Regal Orb",
      simulation: "Regal Orb",
      recipe: "Regal Orb",
      recommendation: "Regal Orb",
      cost: 2,
      side: true,
      cold: true,
      oldAdvice: true,
      builds: [
        ["Echo runner", 8],
        ["Plain runner", 2],
      ],
    };
    const expectedB = {
      league: "Fixture B",
      regal: null,
      dawn: 3,
      base: false,
      valuation: "Manual Review",
      scan: "Dawn Rite",
      simulation: "Dawn Rite",
      recipe: "Dawn Rite",
      recommendation: "Dawn Rite",
      cost: 3,
      side: false,
      cold: false,
      oldAdvice: false,
      builds: [["Echo runner", 4]],
    };
    const shared = {
      spent: 2,
      retained: "Sell",
      incomplete: "Manual Review",
      unknownOdds: true,
    };
    const report = {
      binary,
      expectedA,
      expectedB,
      shared,
      a,
      b,
      restarted,
      interrupted,
      changed,
      restored,
      failed,
      rollback,
    };
    if (process.env.SAVANT_TRANSITION_REPORT)
      writeFileSync(
        process.env.SAVANT_TRANSITION_REPORT,
        JSON.stringify(report, null, 2),
      );
    expect(a).toMatchObject({ ...shared, ...expectedA });
    expect(a.route).toContain("regal");
    expect(interrupted.status).toMatch(/Quarantined/);
    expect(interrupted).toMatchObject({
      base: false,
      regal: null,
      scan: null,
      side: false,
      oldAdvice: false,
      history: a.history,
      valuation: "Manual Review",
    });
    expect(restored.status).toBe("Rolled back");
    expect(b.status).toBe("Activated");
    expect(restarted).toEqual(b);
    expect(a.revision).not.toBe(b.revision);
    expect(accepts({ key: b.key, token: 1 }, { key: a.key, token: 1 })).toBe(
      false,
    );
    for (const step of [b, restarted, failed, rollback, restored]) {
      expect(step).toMatchObject({
        ...shared,
        ...expectedB,
        history: a.history,
        snapshot: b.snapshot,
        revision: b.revision,
      });
      expect(step.route).toContain("action:dawn");
    }
    expect(failed.status).toMatch(/Quarantined/);
    expect(rollback.status).toMatch(/Quarantined/);
  } finally {
    rmSync(home, { recursive: true, force: true, maxRetries: 3 });
  }
}, 60000);
