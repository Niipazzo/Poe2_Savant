import { it, expect } from "vitest";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { compareRelease } from "../packages/adapters/capabilities";
import { release, installRelease } from "../src/release";
import { resolveRelease } from "../src/releaseStore";
import { withClasses, seed, resolveKnowledge } from "../src/knowledge";
import { reference } from "../src/pools";
import { catalogue } from "../src/definitions";
import { names } from "../src/exchangeCatalogue";
import { buildSamples } from "./buildSamples";

it("matches isolated activation for scope-only loss, recovery and stale reviews", async () => {
  const rows = [
    ...withClasses(seed(catalogue, reference, names)),
    ...buildSamples(),
  ];
  const active = JSON.stringify(rows);
  const ids = ["build:echo", "build:plain"];
  const parent = { sequence: 0, id: "bundled" };
  const target = { ...release, league: "Other" };
  const manifest = (body: string, scope = target) =>
    JSON.stringify({
      ...scope,
      source: "https://example.org/audit",
      permission: "private-local",
      verified: true,
      checked: "2026-01-01",
      sequence: 1,
      capabilities: ["builds"],
      format: "catalogue-v1",
      knowledge: createHash("sha256").update(body).digest("hex"),
    });
  const same = compareRelease(
    active,
    manifest(active, release),
    active,
    parent,
  );
  expect(same.builds).toEqual({ before: ids, after: ids });
  expect(same.impact).toEqual([]);
  const body = manifest(active);
  const result = compareRelease(active, body, active, parent);
  expect(result.changed).toEqual([]);
  expect(result.builds).toEqual({ before: ids, after: [] });
  expect(
    result.impact
      .filter((x) => x.id.startsWith("build:") && x.status === "disabled")
      .map((x) => x.id),
  ).toEqual(ids);
  const refreshed = rows.map((x) =>
    "league" in x ? { ...x, league: target.league } : x,
  );
  const revised = JSON.stringify(refreshed);
  const recovery = compareRelease(active, manifest(revised), revised, parent);
  expect(recovery.builds.after).toEqual(ids);
  const ignored = JSON.stringify(
    refreshed.map((x) =>
      x.id === "build:echo" ? { ...x, viability: { state: "ignored" } } : x,
    ),
  );
  expect(
    compareRelease(active, manifest(ignored), ignored, parent).builds.after,
  ).toEqual(["build:plain"]);
  expect(
    compareRelease(active, manifest(revised), revised, {
      ...parent,
      removed: ["interaction:echo"],
    }).builds,
  ).toEqual({ before: ["build:plain"], after: ["build:plain"] });
  for (const [prior, m, payload] of [
    [active + " ", body, active],
    [active, manifest(active, release), active],
    [active, manifest(revised), revised],
  ] as const)
    expect(() =>
      compareRelease(prior, m, payload, parent, [], result.reviewKey),
    ).toThrow(/Stale/);
  expect(
    compareRelease(active, body, active, parent, [], result.reviewKey)
      .reviewKey,
  ).toBe(result.reviewKey);
  expect(release.league).not.toBe(target.league);
  const home = mkdtempSync(join(tmpdir(), "league-impact-"));
  try {
    for (const [file, value] of [
      ["release.json", body],
      ["release-approval.sha256", result.digest],
      ["knowledge-package.json", active],
    ] as const)
      writeFileSync(join(home, file), value);
    installRelease(resolveRelease(home));
    const { loadKnowledge } = await import("../src/knowledgeStore");
    const applied = loadKnowledge(home, catalogue, reference, release);
    expect(applied.status).not.toMatch(/Manual Review|Quarantined/);
    expect(applied.actions.length).toBeGreaterThan(0);
    expect(applied.builds.map((x) => x.build.id)).toEqual(result.builds.after);
    const restored = resolveKnowledge(
      refreshed,
      new Set(),
      reference,
      "restored",
    );
    expect(restored.builds.map((x) => x.build.id).sort()).toEqual(
      recovery.builds.after,
    );
    expect(
      restored.builds.find((x) => x.build.id === "build:plain")?.factor,
    ).toBe(0.25);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
