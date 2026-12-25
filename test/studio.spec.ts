import { route } from "./item-samples";
import { test, expect, _electron } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
test("workspace activation and isolation @e2e", async () => {
  const dir = await mkdtemp(join(tmpdir(), "savant-replay-studio-"));
  const app = await _electron.launch({
    ...(process.env.SAVANT_TEST_EXE
      ? { executablePath: process.env.SAVANT_TEST_EXE }
      : {}),
    args: [
      ...(process.env.SAVANT_TEST_EXE ? [] : ["."]),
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

    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()
        .find((w) => w.webContents.getURL().endsWith("studio.html"))!
        .webContents.send("studio:market");
    });
    await expect(
      page.getByRole("heading", { name: "Market", exact: true }),
    ).toBeVisible();
    await page.getByText("Enter manual rates", { exact: true }).click();
    await page
      .locator('textarea[name="raw"]')
      .fill("Divine Orb,200,Exalted Orb");
    await page.getByText("Save rates").click();
    for (const [side, name] of [
      ["From", "Divine Orb"],
      ["To", "Exalted Orb"],
    ]) {
      await page
        .getByRole("button", { name: side + " currency", exact: true })
        .click();
      await expect(
        page.getByRole("button", { name: "Favourites", exact: true }),
      ).toHaveAttribute("aria-pressed", "true");
      await page.getByRole("button", { name: "Currency", exact: true }).click();
      await page
        .getByRole("button", { name: "Select " + name, exact: true })
        .click();
    }
    await page.getByLabel("From amount").fill("2");
    await expect(page.getByLabel("To amount")).toHaveValue("400");
    await page.getByLabel("To amount").fill("100");
    await expect(page.getByLabel("From amount")).toHaveValue("0.5");
    await page
      .getByRole("button", { name: "From currency", exact: true })
      .click();
    const plus = page.getByRole("button", { name: "Manage favourites" });
    await expect(plus).toHaveCSS("width", "32px");
    await plus.click();
    const pin = page.getByRole("combobox", { name: "Add or remove favourite" });
    await pin.fill("Divine Orb");
    await pin.press("Enter");
    const divine = page.getByRole("button", {
      name: "Select Divine Orb",
      exact: true,
    });
    await expect(divine).toHaveCSS("height", "32px");
    await plus.click();
    await pin.fill("Divine Orb");
    await page
      .getByRole("option", {
        name: "Divine Orb · Remove from favourites",
        exact: true,
      })
      .click();
    await expect(divine).toHaveCount(0);
    await page.getByLabel("Search currencies").fill("Divine Orb");
    await expect(plus).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Select Divine Orb", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Close currency picker" }).click();
    await page.keyboard.press("Escape");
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
    await box.fill(route.fast);
    await inspect.click();
    await page
      .getByRole("button", { name: "Start session", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Stop session", exact: true }),
    ).toBeVisible();
    await box.fill(route.pair);
    await inspect.click();
    await expect(
      page.getByRole("button", { name: "Ignore pending scan" }),
    ).toBeVisible();
    await box.fill("unsupported");
    await inspect.click();
    await expect(page.getByText(/Paste a supported/)).toBeVisible();
    await expect(page.locator("[data-verdict]")).toHaveCount(0);
    expect(app.windows()).toHaveLength(1);
    expect(await page.evaluate(() => "savant" in window)).toBe(false);
    for (const name of [
      "Crafting",
      "Sessions",
      "Market",
      "Capture",
      "Settings",
    ]) {
      await page
        .getByRole("navigation")
        .getByRole("button", { name, exact: true })
        .click();
      await expect(
        page.getByRole("heading", { name, exact: true }),
      ).toBeVisible();
      if (name === "Sessions") {
        const combo = page.getByRole("combobox", { name: "Used currency" });
        await combo.click();
        const labels = await page.getByRole("option").allTextContents();
        expect(labels.length).toBeGreaterThan(5);
        expect(labels).toEqual(
          [...labels].sort((a, b) =>
            a.localeCompare(b, "en", { sensitivity: "base" }),
          ),
        );
        await combo.fill("Divine Orb");
        await combo.press("Enter");
        const cost = page.locator('input[name="cost"]');
        await expect(cost).toHaveValue("200");
        await page.locator('input[name="qty"]').fill("2");
        await expect(cost).toHaveValue("400");
        await cost.fill("7");
        await expect(cost).toHaveValue("7");
        await page.getByRole("button", { name: "Use estimate" }).click();
        await expect(cost).toHaveValue("400");
        await page.getByRole("button", { name: "Add currency" }).click();
        await combo.last().fill("Exalted Orb");
        await combo.last().press("Enter");
        await expect(cost).toHaveValue("401");
        await page.locator("input[name=qty]").last().fill("3");
        await expect(cost).toHaveValue("403");
        await page.getByRole("button", { name: "Remove", exact: true }).click();
        await expect(cost).toHaveValue("400");
        await combo.fill("greater aug");
        await combo.press("Enter");
        await expect(combo).toHaveValue("Greater Orb of Augmentation");
        await expect(page.locator("input[name=currency]")).toHaveValue(
          "Metadata/Items/Currency/CurrencyAddModToMagic2",
        );
      }
      if (name === "Capture") {
        await expect(page.getByText("Disabled", { exact: true })).toBeVisible();
        await page.getByText("Enable Alt+5").click();
        await expect(page.getByText("Alt+5 unavailable")).toBeVisible();
      }
    }
    await expect(
      page.getByLabel("Middle currency").locator("option:checked"),
    ).toHaveText("Chaos Orb");
    await page.getByLabel("Middle currency").selectOption("");
    await page.getByText("Save settings", { exact: true }).click();
    await expect(page.getByText("Settings saved")).toBeVisible();
    await page.getByText("Preview saved overlay").click();
    const compact = () =>
      app.windows().find((w) => w.url().endsWith("#compact"));
    await expect.poll(() => !!compact()).toBe(true);
    expect(
      await compact()!.evaluate(() =>
        window.studio.request({ version: 1, op: "check" }),
      ),
    ).toMatchObject({ ok: false });
    await compact()!.getByText("Dismiss").click();
    await page.close();
    await app.evaluate(({ app }) => {
      app.emit("second-instance", {}, [], "", {});
    });
    await expect.poll(() => !!find(), { timeout: 30000 }).toBe(true);
  } finally {
    await app.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 5 });
  }
});
