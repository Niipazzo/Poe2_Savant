import { it, expect } from "vitest";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { installRelease, release } from "../src/release";
import { resolveRelease } from "../src/releaseStore";
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
it("activates only explicit records on a different patch", async () => {
  const home = mkdtempSync(join(tmpdir(), "package-"));
  try {
    const rows = JSON.stringify([
      { kind: "currency", name: "Dawn", id: "dawn", requires: [] },
    ]);
    const m = {
      build: "987654",
      league: "New",
      sequence: 1,
      source: "https://example.org/review",
      checked: "2026-12-17",
      permission: "private-local",
      verified: true,
      version: "2.0.1",
      patch: "2.0",
      format: "catalogue-v1",
      knowledge: digest(rows),
      capabilities: ["market"],
    };
    const body = JSON.stringify(m);
    const write = (f: string, s: string) => writeFileSync(join(home, f), s);
    write("release.json", body);
    write("release-approval.sha256", digest(body));
    write("knowledge-package.json", rows);
    installRelease(resolveRelease(home));
    const { loadKnowledge } = await import("../src/knowledgeStore");
    const { reference } = await import("../src/pools");
    const active = loadKnowledge(
      home,
      { bases: [], mods: [] },
      reference,
      release,
    );
    expect([...active.currencies]).toEqual([["dawn", "Dawn"]]);
    expect(active.acquisition.classes.size).toBe(0);
    expect(active.actions).toEqual([]);
    expect(active.recipes).toEqual([]);
    expect(active.pool.patch).toBe("2.0");
    write("knowledge-package.json", rows + " ");
    const blocked = loadKnowledge(
      home,
      { bases: [], mods: [] },
      reference,
      release,
    );
    expect(blocked.status).toContain("Manual Review");
    expect(blocked.currencies.size).toBe(0);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
