import { it, expect, describe } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openPreferences } from "../src/preferences";
describe("SQLite @smoke", () => {
  it("persists across reopen and leaves newer schemas untouched", async () => {
    const dir = await mkdtemp(join(tmpdir(), "savant-"));
    const path = join(dir, "prefs.db");
    try {
      const store = openPreferences(path);
      expect(store.read().size).toBe("Medium");
      const profiles = store.profiles();
      expect(profiles.active).toBe("Balanced");
      expect(store.marketScope().unit).toBe("Ex");
      profiles.Balanced = { trade: 0 };
      profiles.Aggressive = { trade: 120 };
      profiles.active = "Aggressive";
      store.saveProfiles(profiles);
      expect(() =>
        store.saveProfiles({ ...profiles, Balanced: { loss: -1 } }),
      ).toThrow();
      const prefs = { size: "Large", corner: "Bottom left" } as const;
      store.save(prefs);
      store.setShortcut("");
      const legacy = new DatabaseSync(path);
      legacy.exec("UPDATE inspection SET letter='Q'");
      legacy.close();
      expect(store.shortcut()).toBe("");
      store.setShortcut("1");
      store.close();
      const next = openPreferences(path);
      expect(next.profiles()).toEqual(profiles);
      expect(next.read()).toEqual(prefs);
      expect(next.shortcut()).toBe("2");
      next.setShortcut("2");
      expect(next.shortcut()).toBe("2");
      next.close();
      const db = new DatabaseSync(path);
      const backup = await readFile(path);
      db.exec("PRAGMA user_version=99");
      db.close();
      const before = await readFile(path);
      expect(() => openPreferences(path)).toThrow(/unsupported/i);
      expect(await readFile(path)).toEqual(before);
      const copy = join(dir, "restored.db");
      await writeFile(copy, backup);
      const restored = openPreferences(copy);
      try {
        expect(restored.profiles()).toEqual(profiles);
        expect(restored.read()).toEqual(prefs);
      } finally {
        restored.close();
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
