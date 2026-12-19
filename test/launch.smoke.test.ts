import { it, expect, describe } from "vitest";
import { _electron } from "playwright";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

describe("launch @smoke", () => {
  it("opens only the workspace and quits cleanly", async () => {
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
              .filter((w) => w.isVisible())
              .map((w) => w.webContents.getURL().endsWith("studio.html")),
          ),
        )
        .toEqual([true]);
      expect(
        (await stat(join(dir, "PoE2Savant", "knowledge.sqlite"))).size,
      ).toBeGreaterThan(0);
    } finally {
      await app.close();
      await rm(dir, { recursive: true, force: true, maxRetries: 3 });
    }
  }, 90000);
});
