import { it, expect, describe } from "vitest";
import { _electron } from "playwright";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

describe("launch @smoke", () => {
  it("shows an inactive preview and quits cleanly", async () => {
    const dir = await mkdtemp(join(tmpdir(), "savant-boot-"));
    const app = await _electron.launch({
      args: ["."],
      env: { ...process.env, LOCALAPPDATA: dir },
    });
    try {
      await expect
        .poll(() =>
          app.evaluate(({ BrowserWindow }) =>
            BrowserWindow.getAllWindows()
              .map((w) => [w.isVisible(), w.isFocused()])
              .filter(([visible]) => visible),
          ),
        )
        .toEqual([[true, false]]);
      expect(
        (await stat(join(dir, "PoE2Savant", "knowledge.sqlite"))).size,
      ).toBeGreaterThan(0);
    } finally {
      await app.close();
      await rm(dir, { recursive: true, force: true, maxRetries: 3 });
    }
  }, 30000);
});
