import { it, expect } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openUpdates, upgrade, origin } from "../src/updates";
import { reference } from "../src/pools";
const pool = {
  ...reference,
  revision: "a".repeat(40),
  source: origin + "a".repeat(40) + "/src/Data",
  reuse: "Private local reference · redistribution unverified",
};
const next = {
  ...pool,
  revision: "b".repeat(40),
  source: origin + "b".repeat(40) + "/src/Data",
  mods: [...pool.mods, { ...pool.mods[0]!, id: "extra", group: "Extra" }],
};
it("skips unchanged records, quarantines collisions and rolls back only the selected patch", () => {
  const db = new DatabaseSync(":memory:");
  const store = openUpdates(db);
  expect(store.install(pool)).toContain("Activated");
  expect(store.install(pool)).toContain("Unchanged");
  expect(store.install(next)).toContain("1 new");
  expect(store.install({ ...next, mods: pool.mods })).toContain("Quarantined");
  expect(store.install({ ...next, source: "unapproved" })).toContain(
    "Quarantined",
  );
  expect(store.install({ ...next, reuse: "" })).toContain("Quarantined");
  expect(store.active()[0]?.revision).toBe(next.revision);
  store.rollback();
  expect(store.active()[0]?.revision).toBe(pool.revision);
  expect(store.install(next)).toContain("Unchanged");
  expect(store.active()[0]?.revision).toBe(pool.revision);
  db.close();
});
it("rolls back interrupted migration and restores a validated previous database @smoke", () => {
  const dir = mkdtempSync(join(tmpdir(), "savant-before-"));
  try {
    const path = join(dir, "test.sqlite");
    const db = new DatabaseSync(path);
    db.exec(
      "CREATE TABLE observations(name TEXT);INSERT INTO observations VALUES('kept');PRAGMA user_version=1",
    );
    expect(() =>
      upgrade(db, path, 2, "DROP TABLE observations;INVALID SQL"),
    ).toThrow();
    expect(db.prepare("SELECT name FROM observations").get()?.name).toBe(
      "kept",
    );
    db.close();
    const file = readdirSync(dir).find((f) => f.endsWith(".bak"))!;
    const backup = new DatabaseSync(join(dir, file), { readOnly: true });
    expect(backup.prepare("SELECT name FROM observations").get()?.name).toBe(
      "kept",
    );
    backup.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it("isolates conflicting base variants and interrupted activation", () => {
  const db = new DatabaseSync(":memory:");
  const store = openUpdates(db);
  store.install(pool);
  expect(
    store.install({
      ...next,
      bases: [...pool.bases, { ...pool.bases[0]!, tags: ["changed"] }],
    }),
  ).toContain("Quarantined");
  expect(
    db
      .prepare("SELECT count(*) n FROM state WHERE id LIKE 'quarantine:%'")
      .get()?.n,
  ).toBe(1);
  db.exec(
    "CREATE TRIGGER stop BEFORE INSERT ON activations BEGIN SELECT RAISE(ABORT,'interrupted'); END;",
  );
  expect(() => store.install(next)).toThrow("interrupted");
  expect(store.active()[0]?.revision).toBe(pool.revision);
  expect(db.prepare("SELECT count(*) n FROM revisions").get()?.n).toBe(1);
  db.exec("DROP TRIGGER stop");
  expect(store.install(next)).toContain("1 new");
  db.close();
});
