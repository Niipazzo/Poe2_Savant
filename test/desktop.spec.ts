import { analyse } from "../src/catalogue";
import { catalogue } from "../src/definitions";
import type { Inspection } from "../src/parser";
import { test, expect, _electron } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { parseItem } from "../src/parser";
import { rare } from "./item-samples";
import { join } from "node:path";

test("preview, settings, dismissal and restart @e2e", async ({}, info) => {
  const dir = await mkdtemp(join(tmpdir(), "savant-ui-"));
  const launch = () =>
    _electron.launch({
      args: ["."],
      env: { ...process.env, LOCALAPPDATA: dir },
    });
  let app = await launch();
  const overlay = async () => {
    await expect
      .poll(
        () =>
          app.windows().filter((w) => w.url().endsWith("index.html")).length,
        { timeout: 45000 },
      )
      .toBe(1);
    const win = app.windows().find((w) => w.url().endsWith("index.html"));
    if (!win) throw new Error("No preview");
    await expect(win.getByText("Ready to inspect")).toBeVisible();
    return win;
  };
  const bounds = () =>
    app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()
        .find((w) => !w.isFocusable())
        ?.getBounds(),
    );
  try {
    const page = await overlay();
    const before = await bounds();
    await page.screenshot({ path: info.outputPath("preview.png") });
    await page.getByRole("button", { name: "Settings" }).last().click();
    await expect
      .poll(() => app.windows().some((w) => w.url().endsWith("#settings")))
      .toBe(true);
    const settings = app.windows().find((w) => w.url().endsWith("#settings"));
    if (!settings) throw new Error("No settings window");
    await settings.getByRole("button", { name: "Market", exact: true }).click();
    const heading = settings.getByRole("heading", { name: "Market Capture" });
    const search = settings.getByRole("textbox", { name: "Filter asks" });
    await expect(search).toBeVisible();
    expect((await search.boundingBox())!.y).toBeGreaterThan(
      (await heading.boundingBox())!.y + (await heading.boundingBox())!.height,
    );
    expect((await search.boundingBox())!.width).toBeGreaterThan(200);
    await settings.getByRole("button", { name: "Review · 0" }).click();
    await expect(settings.getByText("Review queue empty")).toBeVisible();
    await expect(
      settings.getByRole("button", { name: "Enable Alt+5 for this session" }),
    ).toBeVisible();
    await settings
      .getByRole("button", { name: "Enable Alt+5 for this session" })
      .click();
    const disable = settings.getByRole("button", { name: "Disable Alt+5" });
    const conflict = settings.getByText("Alt+5 unavailable");
    await expect(disable.or(conflict)).toBeVisible();
    if (await disable.isVisible()) {
      const help = settings.getByRole("button", {
        name: "Market Capture help",
      });
      await expect(help).toHaveAttribute("aria-expanded", "false");
      await help.click();
      await expect(settings.getByText(/Alt\+5 reads/)).toBeVisible();
    }
    await settings.getByRole("button", { name: "Sound · Tap" }).click();
    await settings.getByLabel("Capture sound").selectOption("Off");
    await expect(
      settings.getByRole("button", { name: "Preview", exact: true }),
    ).toBeDisabled();
    await settings.getByRole("button", { name: "Sound · Off" }).click();
    await settings
      .getByRole("button", { name: "Overlay", exact: true })
      .click();
    const pair = settings.getByRole("button", { name: "Chaos / Div" });
    await pair.click();
    await expect(pair).toHaveAttribute("aria-pressed", "true");
    await settings.getByRole("button", { name: "Ex / Div" }).click();
    await expect(
      settings.getByRole("button", { name: "Medium" }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(settings.getByRole("button", { name: /^Alt\+/ })).toHaveText([
      "Alt+E",
      "Alt+Q",
      "Alt+2",
    ]);
    const nativeCopy = settings.getByRole("button", { name: "Ctrl+C" });
    await nativeCopy.click();
    await expect(nativeCopy).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByText("Hover equipment and press Ctrl+C"),
    ).toBeVisible();
    // Another running copy may own Alt+2. Verify the OS conflict independently.
    await settings.getByRole("button", { name: "Off", exact: true }).click();
    await expect(
      settings.getByRole("button", { name: "Off", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    const available = await app.evaluate(({ globalShortcut }) => {
      if (!globalShortcut.register("Alt+2", () => undefined)) return false;
      globalShortcut.unregister("Alt+2");
      return true;
    });
    for (const name of ["Alt+2", "Alt+E"]) {
      await settings.getByRole("button", { name }).click();
      if (name === "Alt+2" && !available) {
        await expect(settings.getByRole("alert")).toBeVisible();
        continue;
      }
      await expect(
        page.getByText("Hover equipment and press " + name),
      ).toBeVisible();
    }
    await expect(
      page.getByText("Hover equipment and press Alt+E"),
    ).toBeVisible();
    const reserved = await app.evaluate(({ globalShortcut }) =>
      globalShortcut.register("Alt+Q", () => undefined),
    );
    try {
      await settings.getByRole("button", { name: "Alt+Q" }).click();
      await expect(settings.getByRole("alert")).toBeVisible();
      await expect(
        settings.getByRole("button", { name: "Alt+E" }),
      ).toHaveAttribute("aria-pressed", "true");
    } finally {
      if (reserved)
        await app.evaluate(({ globalShortcut }) =>
          globalShortcut.unregister("Alt+Q"),
        );
    }
    await settings.getByRole("button", { name: "Large" }).click();
    await expect(page.locator("main")).toHaveCSS("font-size", "16px");
    await settings.getByRole("button", { name: "Bottom left" }).click();
    await expect.poll(bounds).toMatchObject({ width: 416 });
    await expect.poll(async () => (await bounds())?.x).not.toBe(before?.x);
    const after = await bounds();
    await settings.screenshot({ path: info.outputPath("settings.png") });
    await page.getByRole("button", { name: "Hide overlay" }).click();
    const visible = () =>
      app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows().some(
          (w) => !w.isFocusable() && w.isVisible(),
        ),
      );
    await expect.poll(visible).toBe(false);
    await settings.getByText("Show overlay").click();
    await expect.poll(visible).toBe(true);
    expect(
      await app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()
          .find((w) => !w.isFocusable())
          ?.isFocused(),
      ),
    ).toBe(false);
    await app.close();
    app = await launch();
    await expect((await overlay()).locator("main")).toHaveCSS(
      "font-size",
      "16px",
    );
    await expect.poll(bounds).toEqual(after);
    await expect(
      (await overlay()).getByText("Hover equipment and press Alt+E"),
    ).toBeVisible();
    const view = await overlay();
    const send = (result: Inspection) =>
      app.evaluate(({ BrowserWindow }, message) => {
        const preview = BrowserWindow.getAllWindows().find(
          (w) => !w.isFocusable(),
        );
        if (!preview) throw new Error("Missing overlay");
        if (message.status === "Item")
          preview.setBounds({ y: 50, height: 440 });
        preview.webContents.send("inspection", message);
      }, result);
    const ring = parseItem(rare);
    if (ring.status !== "Item") throw new Error("Missing ring");
    await send({ ...ring, summary: analyse(ring, catalogue) });
    await expect(view.getByText(/Preliminary/)).toBeVisible();
    await expect(view.locator(".verdict")).toHaveCount(0);
    await app.evaluate(({ BrowserWindow }) => {
      const preview = BrowserWindow.getAllWindows().find(
        (w) => !w.isFocusable(),
      )!;
      preview.webContents.send("estimate", {
        decision: { verdict: "Manual Review", reason: "Check unknown rolls." },
        estimate: null,
      });
      preview.webContents.send("overlay:expanded", true);
    });
    await expect(view.getByText(/Preliminary/)).toHaveCount(0);
    await expect(
      view.getByText("Open slots · 2 prefix · 0 suffix"),
    ).toBeVisible();
    await expect(
      view.locator(".mod").getByText(/Light Radius And Mana Regeneration/),
    ).toBeAttached();
    await view.screenshot({ path: info.outputPath("catalogue.png") });
    await expect(
      view.getByRole("heading", { name: "Rune Loop" }),
    ).toBeVisible();
    await expect(view.getByText("Implicit", { exact: true })).toBeAttached();
    await send({
      ...ring,
      summary: analyse(ring, catalogue),
      notice: {
        id: "stale",
        state: "saved",
        canConfirm: true,
        stats: [{ line: 0, count: 2, added: false, ranges: [[7, 8]] }],
      },
    });
    await expect(view.getByText("Manual Review")).toBeVisible();
    await expect(view.getByText("Observed · 2 items · 7–8")).toBeAttached();
    await expect(
      view.getByText(/Vaporous|Evasion Rating · defences/).first(),
    ).toBeAttached();
    await view.screenshot({ path: info.outputPath("discovery.png") });
    await view.getByRole("button", { name: "Different item?" }).click();
    await view.getByRole("button", { name: "Cancel" }).click();
    await view.getByRole("button", { name: "Different item?" }).click();
    await view.getByRole("button", { name: "Yes, count separately" }).click();
    await expect(view.getByText("Inspect again to confirm.")).toBeVisible();
    await send(parseItem(""));
    await expect(view.getByText("Couldn’t read this item.")).toBeVisible();
    await expect(view.getByText("Rune Loop")).toHaveCount(0);
  } finally {
    await app.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  }
});
