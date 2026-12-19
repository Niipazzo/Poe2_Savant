import { it, expect } from "vitest";
import { mkdtempSync, writeFileSync, rmSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { baseline } from "../src/release";
import {
  approveRelease,
  resolveRelease,
  commitRelease,
} from "../src/releaseStore";
import { release, workerScope, resolveContext } from "../src/gameContext";
import { hash } from "../src/knowledgeStore";

const fixture = {
  ...release,
  sequence: 1,
  knowledge: baseline.knowledge,
  capabilities: baseline.capabilities,
  source: "https://example.org/review",
  checked: "2026-12-17",
  permission: "private-local",
  verified: true,
};
it("checks independent approval, capabilities, review and compatibility", () => {
  const body = JSON.stringify(fixture);
  expect(() => approveRelease(body, hash(body + " "))).toThrow();
  for (const change of [
    { capabilities: ["inspection"] },
    { capabilities: ["market", "market", "builds", "crafting"] },
    { knowledge: "0".repeat(64) },
    { patch: "9.0" },
    { league: " " },
    { source: "file:///local" },
    { permission: "unknown" },
    { checked: "2999-01-01" },
    { verified: false },
    { approval: hash(body) },
  ]) {
    const invalid = JSON.stringify({ ...fixture, ...change });
    expect(() => approveRelease(invalid, hash(invalid))).toThrow();
  }
});
it("checks the pin again on commit and rejects downgrade, replacement and deletion after restart", () => {
  const home = mkdtempSync(join(tmpdir(), "manifest-"));
  const db = new DatabaseSync(join(home, "active-knowledge.sqlite"));
  const pin = join(home, "release-approval.sha256");
  function approve(sequence: number, league = "Test") {
    const body = JSON.stringify({ ...fixture, sequence, league });
    writeFileSync(join(home, "release.json"), body);
    writeFileSync(pin, hash(body));
    return resolveRelease(home);
  }
  try {
    const first = approve(1);
    const next = approve(2);
    expect(() => commitRelease(home, db, first)).toThrow();
    commitRelease(home, db, next);
    expect(resolveRelease(home)).toEqual(next);
    expect(approve(1).blocked).toBe(true);
    expect(approve(2, "Other").blocked).toBe(true);
    unlinkSync(pin);
    unlinkSync(join(home, "release.json"));
    expect(resolveRelease(home).blocked).toBe(true);
  } finally {
    db.close();
    rmSync(home, { recursive: true, force: true });
  }
});
it("checks worker payloads against the active release and revision", () => {
  const id = {
    key: resolveContext(release, release, "current", {}).key,
    token: 1,
  };
  const view = { revision: "current", input: release };
  expect(workerScope(id, view)).toBe(true);
  expect(workerScope(id, { ...view, revision: "old" })).toBe(false);
  expect(
    workerScope(id, { ...view, input: { ...release, league: "other" } }),
  ).toBe(false);
});

it("binds a disjoint catalogue to a different patch without the starter inventory", () => {
  const home = mkdtempSync(join(tmpdir(), "package-"));
  try {
    const rows = JSON.stringify([
      { kind: "currency", name: "Dawn", id: "dawn", requires: [] },
    ]);
    const m = {
      ...fixture,
      version: "2.0.1",
      patch: "2.0",
      format: "catalogue-v1",
      knowledge: hash(rows),
      capabilities: ["market"],
    };
    const body = JSON.stringify(m);
    writeFileSync(join(home, "release.json"), body);
    writeFileSync(join(home, "release-approval.sha256"), hash(body));
    expect(resolveRelease(home).blocked).toBe(true);
    writeFileSync(join(home, "knowledge-package.json"), rows);
    expect(resolveRelease(home)).toMatchObject({
      blocked: false,
      game: { patch: "2.0" },
      capabilities: ["market"],
    });
    writeFileSync(join(home, "knowledge-package.json"), rows + " ");
    expect(resolveRelease(home).blocked).toBe(true);
    const invalid = JSON.stringify({ ...m, capabilities: ["unknown"] });
    expect(() => approveRelease(invalid, hash(invalid))).toThrow();
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
