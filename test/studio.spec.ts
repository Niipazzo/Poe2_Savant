import { route } from "./item-samples";
import { test, expect, _electron } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
test("workspace activation and isolation @e2e", async () => {
  const dir = await mkdtemp(join(tmpdir(), "savant-replay-studio-"));
  const app = await _electron.launch({
    args: [
      ".",
      "--studio",
      "--offline-replay",
      "--force-device-scale-factor=1.5",
    ],
    env: { ...process.env, LOCALAPPDATA: dir },
  });
  try {
    const find = () =>
      app.windows().find((w) => w.url().endsWith("studio.html"));
    await expect.poll(() => !!find(), { timeout: 30000 }).toBe(true);
    const page = find()!;
    await expect(page.getByText("Equipment inspection")).toBeVisible();
    expect(await page.evaluate(() => typeof require)).toBe("undefined");
    expect(
      await page.evaluate(() =>
        window.studio.request({ version: 2, op: "read" } as never),
      ),
    ).toMatchObject({ ok: false });
    await page.getByText("Knowledge", { exact: true }).click();
    await expect(page.getByText("Game knowledge")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByText("Equipment inspection")).toBeVisible();

    const box = page.getByLabel("Item text");
    const inspect = page.getByRole("button", { name: "Inspect item" });
    await box.fill(route.pair);
    await inspect.click();
    await expect(page.locator("[data-verdict]")).toBeVisible();
    await page.screenshot({
      path: join(tmpdir(), "studio-check.png"),
      fullPage: true,
    });
    await page.evaluate(
      async (items) => {
        await Promise.all(
          items.map((text) =>
            window.studio.request({ version: 1, op: "inspect", text }),
          ),
        );
      },
      [route.fast, route.hit],
    );
    await expect(page.getByText("Quiet Step", { exact: true })).toBeVisible();
    await expect(page.locator("[data-verdict]")).toBeVisible();
    await box.fill("unsupported");
    await inspect.click();
    await expect(page.getByText(/Paste a supported/)).toBeVisible();
    await expect(page.locator("[data-verdict]")).toHaveCount(0);
    await page.close();
    await app
      .windows()
      .find((w) => w.url().endsWith("index.html"))!
      .getByText("Open Savant")
      .click();
    await expect.poll(() => !!find(), { timeout: 30000 }).toBe(true);
  } finally {
    await app.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 5 });
  }
});
