import { baseline } from "../src/release";
import { execFileSync } from "node:child_process";
import { rankNext } from "../src/craftWorkflows";
import { test, expect, _electron } from "@playwright/test";
import { z } from "zod";
import { buildSamples } from "./buildSamples";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { mkdtemp, cp, rm, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import {
  rare,
  rapidQuiver,
  trap,
  waystone,
  route,
  sandals,
  trail,
  spanBoots,
} from "./item-samples";

test("discovery, distinct confirmation and restart @e2e", async () => {
  const root = await mkdtemp(join(tmpdir(), "savant-discovery-"));
  try {
    await fixtureClient(root);
    const launch = (detected = false) =>
      _electron.launch({
        args: [root],
        env: {
          ...process.env,
          LOCALAPPDATA: root,
          TEST_BUILD: detected ? "yes" : "",
        },
      });
    for (const restart of [false, true]) {
      const app = await launch(true);
      try {
        const requests = () =>
          app.evaluate(() => Reflect.get(globalThis, "requests") as number);
        const view = await app.firstWindow();
        await expect(view.getByText("Ready to inspect")).toBeVisible();
        const scan = (text: string) =>
          app.evaluate(
            (_, value) =>
              (
                globalThis as typeof globalThis & {
                  fixture: (s: string) => void;
                }
              ).fixture(value),
            text,
          );
        if (!restart) {
          await scan("not an item");
          const error = view.getByText("Couldn’t read this item.");
          await error.click();
          await expect
            .poll(() =>
              app.evaluate(() => Reflect.get(globalThis, "copied") as string),
            )
            .toBe("Couldn’t read this item.");
          await expect(error).toBeVisible();
        }
        await scan(rapidQuiver);
        await expect(
          view.getByText(
            /Price check first.*T1.*Attack Speed.*T2.*Projectile Speed/,
          ),
        ).toBeVisible();
        await expect(view.locator(".next-craft")).toHaveCount(0);
        await scan(rare);
        const details = view.getByRole("button", {
          name: "Details",
          exact: true,
        });
        await expect(details).toBeVisible();
        await expect(view.locator(".inspection-grid")).toHaveCount(0);
        await expect(view.getByText("Confidence · Low")).toBeVisible();
        await expect(
          view.getByText("Review details before spending"),
        ).toBeVisible();
        await details.click();
        await expect(
          view.getByRole("button", { name: "Collapse" }),
        ).toBeVisible();
        expect(
          await app.evaluate(({ BrowserWindow }) =>
            BrowserWindow.getAllWindows()[0]?.isFocused(),
          ),
        ).toBe(false);
        if (!restart) {
          await expect(
            view.getByText("1 new modifier line recorded locally."),
          ).toBeVisible();
          await expect(view.getByText("Observed · 1 item · 8")).toBeAttached();
          await scan(rare);
          await view.getByRole("button", { name: "Different item?" }).click();
          await view
            .getByRole("button", { name: "Yes, count separately" })
            .click();
          await expect(view.getByText("Separate item recorded.")).toBeVisible();
        }
        await expect(view.getByText("Observed · 2 items · 8")).toBeAttached();
        if (restart) {
          await scan(rare.replace("+8(7-10)", "+9(7-10)"));
          await expect(
            view.getByText("Observed · 3 items · 8–9"),
          ).toBeAttached();
        }
        await expect(view.getByText("Manual Review")).toBeVisible();
        await expect(
          view.getByText("Open slots · 2 prefix · 0 suffix"),
        ).toBeVisible();
        if (restart) {
          const toggle = () =>
            app.evaluate(() =>
              (
                globalThis as typeof globalThis & { toggleOverlay: () => void }
              ).toggleOverlay(),
            );
          const visible = () =>
            app.evaluate(({ BrowserWindow }) =>
              BrowserWindow.getAllWindows()[0]?.isVisible(),
            );
          await app.evaluate(({ BrowserWindow }) => {
            const win = BrowserWindow.getAllWindows()[0]!;
            const transitions: string[] = [];
            Reflect.set(globalThis, "transitions", transitions);
            win.on("hide", () => transitions.push("hide"));
            win.on("show", () => transitions.push("show"));
          });
          for (const [text, heading] of [
            [route.start, "Possible step · Transmutation"],
            [route.fast, "Possible step · Augmentation"],
            [route.pair, "Possible step · Regal"],
            [route.hit, "Stop · Target met"],
            [route.pair, "Possible step · Regal"],
            [route.miss, "Stop · Partial result"],
            [route.weak, "Stop · Target missed"],
          ] as const) {
            await scan(text);
            await expect(
              view.getByText(heading, { exact: true }),
            ).toBeVisible();
          }
          await view.getByText("Actions and evidence").click();
          await expect(view.getByText(/Reference patch 1\.0/)).toBeVisible();
          await scan(`Item Class: Boots
Rarity: Rare
Quiet Step
Rough Greaves
--------
Item Level: 80
League: Conquerors of Wraeclast
Patch: 1.0
--------
{ Prefix Modifier "Cheetah's" (Tier: 3) }
30% increased Movement Speed`);
          await expect(view.getByText(/Modifier conflict/)).toBeAttached();
          await scan(route.start);
          await view.getByText(/^Modifier pool/).click();
          await view.getByText(/^Prefix · \d+ tiers/).click();
          await expect(view.getByText(/Weight Unknown/).first()).toBeVisible();
          await scan(route.start + "\nPatch: 9.0");
          await expect(
            view.getByText("Scanned item and active market disagree.").first(),
          ).toBeVisible();
          await view.getByText("Actions and evidence").click();
          await expect(
            view.getByText("Reference patch 1.0 · Active patch 1.0"),
          ).toBeVisible();
          await view.getByRole("link", { name: "Currency rules" }).click();
          await expect
            .poll(() =>
              app.evaluate(() => Reflect.get(globalThis, "opened") as string),
            )
            .toBe("https://lockit.gg/poe2/crafting/");
          for (const [text, heading] of [
            [sandals, "Magic slots full"],
            [trail, "Rare · All slots filled"],
            [spanBoots, "Rare · Open affixes"],
          ] as const) {
            await scan(text);
            await expect(
              view.getByText(heading, { exact: true }),
            ).toBeVisible();
            await expect(view.getByText("Saving locally…")).toHaveCount(0);
            const layout = await view.locator(".item").evaluate((e) => ({
              height: e.clientHeight,
              overflow: e.scrollHeight - e.clientHeight,
              width: e.clientWidth,
            }));
            if (layout.height >= 640 && layout.width >= 730)
              expect(layout.overflow).toBe(0);
            await expect(
              view.getByText("Craft profitability unknown.", { exact: true }),
            ).toBeVisible();
            await expect(view.getByText(/Possible step/)).toHaveCount(0);
          }
          await scan(waystone);
          await expect(view.getByText("Actions and evidence")).toHaveCount(0);
          await expect(
            view.getByText("4 new modifier lines recorded locally."),
          ).toBeVisible();
          await expect(view.getByText("Bleak Navigation")).toBeVisible();
          expect(
            await app.evaluate(
              () => Reflect.get(globalThis, "transitions") as string[],
            ),
          ).toEqual([]);
          await toggle();
          await expect.poll(visible).toBe(false);
          await toggle();
          await expect.poll(visible).toBe(true);
          await expect(
            view.getByText("4 new modifier lines recorded locally."),
          ).toBeVisible();
          await toggle();
          await scan(trap);
          await expect(details).toBeVisible();
          await details.click();
          await expect.poll(visible).toBe(true);
          await expect(
            view.getByText("3 new modifier lines recorded locally."),
          ).toBeVisible();
          await expect(
            view.getByText("Grants Skill: Shrapnel Trap"),
          ).toBeAttached();
          await scan(trap);
          await expect(view.getByText("Different item?")).toBeVisible();
          await expect(
            view.getByText("Observed · 1 item · 11 / 177"),
          ).toBeAttached();
        }
        await scan(route.start);
        await expect(
          view.getByRole("heading", { name: "Rough Greaves" }),
        ).toBeVisible();
        const windowReady = app.waitForEvent("window");
        await view.getByRole("button", { name: "Settings" }).last().click();
        const panel = await windowReady;
        const header = panel.locator(".settings-nav");
        const original = await header.boundingBox();
        const switcher = header.getByRole("navigation");
        const button = await switcher.boundingBox();
        await panel
          .getByRole("button", { name: "Crafting", exact: true })
          .click();
        await panel.getByRole("button", { name: "Risk profiles" }).click();
        const profile = panel.getByRole("combobox", {
          name: "Risk profile",
          exact: true,
        });
        const limit = panel.getByRole("textbox", {
          name: /^Maximum investment/,
        });
        const saveProfile = panel.getByRole("button", {
          name: "Save and activate",
        });
        await expect(profile).toHaveValue("Balanced");
        await expect(limit).toHaveValue(restart ? "77" : "150");
        if (!restart) {
          await limit.fill("-1");
          await saveProfile.click();
          await expect(panel.getByRole("alert")).toContainText("non-negative");
          await limit.fill("77");
          await saveProfile.click();
          await profile.selectOption("Aggressive");
          await expect(limit).toHaveValue("500");
          await limit.fill("600");
          await saveProfile.click();
          await profile.selectOption("Balanced");
          await expect(limit).toHaveValue("77");
          await saveProfile.click();
        } else {
          await profile.selectOption("Aggressive");
          await expect(limit).toHaveValue("600");
          await panel
            .getByRole("button", { name: "Reset Maximum investment" })
            .click();
          await expect(limit).toHaveValue("500");
          await saveProfile.click();
        }
        await panel
          .getByRole("button", { name: "Currencies", exact: true })
          .click();
        await expect(panel.getByRole("searchbox")).toBeFocused();
        if (!restart) {
          await panel.getByRole("button", { name: "Bulk import" }).click();
          await expect(panel.getByLabel("Price rows")).toBeVisible();
          expect(await header.boundingBox()).toEqual(original);
          expect(await switcher.boundingBox()).toEqual(button);
          const paste = panel.getByLabel("Price rows");
          await paste.fill("Divine Orb,240,Ex\nBad,1,Div");
          await expect(panel.getByText("Latest inspection")).toBeHidden();
          await header
            .getByRole("button", { name: "Overlay", exact: true })
            .click();
          await header.getByRole("button", { name: "Currencies" }).click();
          await expect(paste).toHaveValue("Divine Orb,240,Ex\nBad,1,Div");
          await panel.getByText(/^Market settings/).click();
          await expect(
            panel.getByLabel("Game version", { exact: true }),
          ).toBeDisabled();
          await panel.getByText(/^Market settings/).click();
          await expect(panel.getByText(/Row 2 needs/)).toBeVisible();
          await paste.fill("Divine Orb,240,Ex\nPerfect Regal Orb,0.25,Div");
          await panel.getByRole("button", { name: "Import 2 prices" }).click();
          await expect(
            panel.getByText("60.00 Ex", { exact: true }),
          ).toBeVisible();
        }
        await panel
          .getByRole("button", { name: "Crafting", exact: true })
          .click();
        const sections = panel.getByRole("navigation", {
          name: "Crafting sections",
        });
        await expect(sections.getByRole("button")).toHaveCount(5);
        await expect(
          sections.getByRole("button", { name: "Overview" }),
        ).toHaveAttribute("aria-pressed", "true");
        await expect(panel.locator(".roll-panel")).toBeHidden();
        await expect(
          panel.getByRole("button", { name: "Save observation" }),
        ).toHaveCount(0);
        await sections.getByRole("button", { name: "Item prices" }).click();
        await expect(
          panel
            .locator(".bench-grid > .bench-card")
            .getByText("Rough Greaves", { exact: true }),
        ).toBeVisible();
        if (!restart) {
          expect(await header.boundingBox()).toEqual(original);
          expect(await switcher.boundingBox()).toEqual(button);
          for (const name of ["Save observation", "Clear draft"]) {
            const lines = await panel
              .getByRole("button", { name })
              .evaluate((button) => {
                const range = document.createRange();
                range.selectNodeContents(button);
                return range.getClientRects().length;
              });
            expect(lines).toBe(1);
          }
          await panel.getByLabel("Value", { exact: true }).fill("75");
          await sections.getByRole("button", { name: "Overview" }).click();
          await sections.getByRole("button", { name: "Item prices" }).click();
          await expect(panel.getByLabel("Value", { exact: true })).toHaveValue(
            "75",
          );
          await panel.getByText(/^Market settings/).click();
          await expect(
            panel.getByLabel("League", { exact: true }),
          ).toBeDisabled();
          await panel.getByText(/^Market settings/).click();
          await scan(route.hit);
          await expect(
            view.getByRole("heading", { name: "Quiet Step" }),
          ).toBeVisible();
          const savePinned = panel.getByRole("button", {
            name: "Save observation",
          });
          await expect(
            panel.getByText(/Latest scan.*Quiet Step/),
          ).toBeVisible();
          await expect(savePinned).toBeDisabled();
          await panel
            .getByRole("checkbox", { name: /Save to Rough Greaves/ })
            .check();
          await savePinned.click();
          await expect(
            panel.getByRole("checkbox", { name: /Save to Rough Greaves/ }),
          ).not.toBeChecked();
        }
        await expect(
          panel.getByText("75 Ex", { exact: true }).first(),
        ).toBeVisible();
        if (!restart) {
          await expect(view.getByText(/Your estimate/)).toHaveCount(0);
          await panel.getByRole("button", { name: "Use latest scan" }).click();
          await expect(
            panel
              .locator(".bench-grid > .bench-card")
              .getByText("Quiet Step", { exact: true }),
          ).toBeVisible();
          await expect(panel.getByText("75 Ex", { exact: true })).toHaveCount(
            0,
          );
          await scan(route.pair);
          const click = (name: string) =>
            panel.getByRole("button", { name, exact: true }).click();
          await click("Use latest scan");
          await click("Mechanics");
          await expect(panel.locator(".mechanic-counts button")).toHaveCount(3);
          expect(
            await panel
              .locator(".mechanic-counts button")
              .evaluateAll((buttons) =>
                buttons.every(
                  (b) =>
                    b.scrollWidth <= b.clientWidth &&
                    b.scrollHeight <= b.clientHeight,
                ),
              ),
          ).toBe(true);
          await panel
            .getByLabel("Search mechanics")
            .fill("Orb of Augmentation");
          await panel
            .locator(".mechanic-list")
            .getByText("Orb of Augmentation", { exact: true })
            .click();
          await expect(panel.getByText("Independent example")).toBeVisible();
          await click("Clear");
          await panel.getByLabel("Mechanic family").selectOption("Reforging");
          await expect(
            panel.locator("b").filter({ hasText: /^Sanguar Resin$/ }),
          ).toBeVisible();
          await click("Crafting");
          await click("Mechanics");
          await scan(
            route.pair.replace(
              "Item Level: 70",
              "Item Level: 70\nLeague: Conquerors of Wraeclast",
            ),
          );
          await click("Eligible only");
          await expect(
            panel
              .locator(".mechanic-list")
              .getByText("Regal Orb", { exact: true }),
          ).toBeVisible();
          await expect(
            panel
              .locator(".mechanic-list")
              .getByText("Omen of Sinistral Coronation", { exact: true }),
          ).toBeVisible();
          await click("Crafting");

          await click("Overview");
          await click("Details");
          await click("Returns");
          const returnsPanel = panel.locator(".returns-panel");
          await expect(returnsPanel.getByText("Craft or stop?")).toBeVisible();
          await expect(returnsPanel.getByLabel("Target name 1")).toBeVisible();
          await returnsPanel
            .getByRole("button", { name: "Pin", exact: true })
            .first()
            .click();
          await returnsPanel
            .getByRole("button", { name: "Return to Auto" })
            .click();
          await panel.screenshot({
            path: test.info().outputPath("returns.png"),
          });
          await click("Simulation");
          const sim = panel.locator(".simulation");
          await expect(sim.getByText("Alternative routes")).toBeVisible();
          const body = sim
            .locator(".route-list button")
            .filter({ hasText: "Essence of the Body" })
            .first();
          await expect(body).toContainText("Guaranteed mod");
          await body.click();
          await sim.locator(".sim-options button").first().click();
          await expect(
            sim.getByText(/Guaranteed prefix · rescan/),
          ).toBeVisible();
          await click("Reset simulation");
          await expect(
            sim
              .locator(".route-list button")
              .filter({ hasText: "Regal Orb" })
              .first(),
          ).toContainText("Regal Orb");
          await expect(sim.getByLabel("Next action")).toHaveValue("regal");
          await sim
            .locator(".route-list button")
            .filter({ hasText: "Greater Regal Orb" })
            .first()
            .click();
          await expect(sim.getByLabel("Next action")).toHaveValue(
            "regal:Greater",
          );
          await sim.locator(".sim-options button").first().click();
          await expect(sim.getByText(/Rare · Rough Greaves/)).toBeVisible();
          await click("Reset simulation");
          await expect(sim.getByLabel("Next action")).toHaveValue("regal");
          await panel.screenshot({
            path: test.info().outputPath("guided.png"),
          });
          await click("Overview");
          const outcome = panel.locator(".outcome");
          await outcome.locator("summary").click();
          await outcome.getByLabel("Find outcome").fill("Robust");
          await outcome
            .getByLabel("Possible addition")
            .selectOption({ index: 1 });
          await expect(outcome).toContainText("1 × Regal Orb");
          await expect(outcome).toContainText("Magic → Rare");
          await outcome.getByRole("button", { name: "Reset preview" }).click();
          await expect(outcome).toContainText("0 × Regal Orb");
          await outcome.locator("summary").click();
          const rollPanel = panel.locator(".roll-panel");
          await rollPanel.getByText(/^Modifier pool/).click();
          await expect(rollPanel).toContainText("2 prefix / 2 suffix");
          await rollPanel.getByRole("button", { name: "Augmentation" }).click();
          await expect(rollPanel).toContainText("Both affix sides are full");
          await rollPanel.getByRole("button", { name: "Regal" }).click();
          await rollPanel.getByRole("button", { name: "Perfect" }).click();
          await expect(rollPanel).toContainText("Mod level 50+");
          await rollPanel
            .getByLabel("Target modifier")
            .selectOption("IncreasedLife");
          await rollPanel.getByLabel("Minimum target roll").fill("90");
          await expect(rollPanel.locator(".roll-odds")).toContainText(
            "Unknown",
          );
          await scan(route.pair);
          await scan(sandals);
          await expect(view.locator(".magic-paths")).toContainText("100–119");
          await scan(
            sandals.replace(
              "Item Level: 55",
              "Item Level: 55\nLeague: Conquerors of Wraeclast",
            ),
          );
          const next = view.locator(".next-craft");
          await expect(next).toContainText("Profitability unverified");
          await expect(next.locator("details[open]")).toHaveCount(0);
          await next.getByText(/^Protect 2/).click();
          await next.getByRole("checkbox").first().uncheck();
          await expect(next).toContainText("Expendable by choice");
          await next.getByText(/^Protect 1/).click();
          await scan(sandals);
          await expect(panel.locator(".upgrade-options")).toContainText(
            "Regal Orb",
          );
          await expect(panel.locator(".upgrade-options")).toContainText(
            "Essence of the Body",
          );

          await click("Summary");
          await expect(
            panel.locator(".upgrade-options .technique"),
          ).toHaveCount(3);
          await expect(panel.locator(".roll-panel")).toBeHidden();
          await expect(panel.locator(".affix-line").first()).toContainText(
            "Prefix",
          );
          await expect(
            panel.getByLabel("Filter crafting options"),
          ).toBeHidden();
          await click("Recipes");
          await expect(panel.locator(".recipe-focus")).toContainText(
            "Keep movement speed and add Life",
          );
          await expect(panel.locator(".recipe-focus")).toContainText("100–119");
          expect(
            await panel
              .locator(".recipe-focus h3")
              .first()
              .evaluate((h) => h.clientHeight < 40 && h.clientWidth > 150),
          ).toBe(true);
          await panel.getByLabel("Search recipes").fill("Homogenising");
          await expect(panel.locator(".recipe-focus")).toContainText(
            "Drops disabled",
          );
          await expect(
            panel.locator(".recipe-focus .recipe-option"),
          ).toHaveCount(0);
          await panel.getByLabel("Search recipes").fill("");
          await scan(route.pair);
          await expect(panel.locator(".recipe-scan")).toContainText(
            "Rough Greaves",
          );
          await click("Crafting");
          await click("Item prices");
          await expect(
            panel
              .getByRole("combobox", { name: "Observation" })
              .locator('option[value="BodyLow"]'),
          ).toHaveCount(0);
          await click("Currencies");
          await click("Bulk import");
          await panel
            .getByLabel("Price rows")
            .fill(
              "Essence of the Body,5,Ex\nGreater Essence of the Body,40,Ex",
            );
          await click("Import 2 prices");
          await click("Crafting");
          const observe = async (type: string, amount: string) => {
            await panel
              .getByRole("combobox", { name: "Observation" })
              .selectOption(type);
            await panel.getByLabel("Value", { exact: true }).fill(amount);
            if (type !== "As-is")
              await panel
                .getByLabel(
                  type === "Checked"
                    ? /Independent price evidence/
                    : "Craft and expected result",
                )
                .fill("fixture");
            await click("Save observation");
            await expect(
              panel.getByLabel("Value", { exact: true }),
            ).toHaveValue("");
          };
          const saleUnit = panel.getByRole("combobox", {
            name: "Currency",
            exact: true,
          });
          await saleUnit.selectOption("Chaos");
          await observe("As-is", "2.5");
          await expect(view.locator(".verdict")).toContainText("2.5 Chaos");
          await saleUnit.selectOption("Ex");
          await observe("As-is", "40");
          await expect(
            view.getByText("Manual Review", { exact: true }),
          ).toBeVisible();
          await expect(view.getByText("Confidence · Low")).toBeVisible();
          await scan(
            route.hit +
              '\n{ Prefix Modifier "Beryl" }\n+12(10-14) to maximum Mana\n{ Suffix Modifier "of the Seal" }\n+8(6-10)% to Cold Resistance\n{ Suffix Modifier "of the Cloud" }\n+8(6-10)% to Lightning Resistance',
          );
          await click("Use latest scan");
          await expect(
            panel
              .locator(".bench-grid > .bench-card")
              .getByText("Quiet Step", { exact: true }),
          ).toBeVisible();
          await observe("As-is", "5");
          await expect(
            view.getByText("Manual Review", { exact: true }),
          ).toBeVisible();
          await observe("Checked", "5");
          await expect(
            view.getByText("Manual Review", { exact: true }),
          ).toBeVisible();
          await observe("As-is", "40");
          await expect(view.getByText("Sell", { exact: true })).toBeVisible();
          await observe("Checked", "5");
          await expect(
            view.getByText(/conflicts with the sell-now/),
          ).toBeVisible();
          await scan(sandals);
          await expect(view.locator(".magic-paths")).toContainText("100–119");
          await click("Overview");
          await click("Summary");
          await expect(panel.locator(".roll-panel")).toBeHidden();
          await expect(
            panel.locator(".inspection-card .scan strong"),
          ).toHaveCSS("color", "rgb(140, 167, 255)");
          await click("Item prices");
          await click("Use latest scan");
          await scan(spanBoots);
          await expect(
            panel.getByText(/Latest scan.*Blood Span/),
          ).toBeVisible();
          await expect(
            panel.getByRole("checkbox", { name: /Save to Gazelle/ }),
          ).toBeVisible();
          await click("Use latest scan");
          await expect(
            panel.getByRole("checkbox", { name: /Save to Gazelle/ }),
          ).toHaveCount(0);
          await expect(
            panel
              .locator(".bench-grid > .bench-card")
              .getByText("Blood Span", { exact: true }),
          ).toBeVisible();
          await observe("As-is", "1");
          await panel
            .getByRole("combobox", { name: "Observation" })
            .selectOption("Listing");
          await panel.getByLabel("Value", { exact: true }).fill("1");
          await panel
            .getByLabel("Comparable item and source")
            .fill("private note");
          await click("Save observation");
          await expect(panel.getByLabel("Value", { exact: true })).toHaveValue(
            "",
          );
          await scan(spanBoots);
          await expect(view.locator(".verdict")).toContainText(
            "1 Ex is below your 20 Ex",
          );
          await expect(view.locator(".verdict")).toContainText(
            "Listing · 1 Ex",
          );
          await expect(
            view.getByText(/Unknown modifiers may change/),
          ).toHaveCount(0);
          await view.getByRole("button", { name: "Copy report" }).click();
          await expect(
            view.getByRole("button", { name: "Copied", exact: true }),
          ).toBeVisible();
          const report = await app.evaluate(
            () => Reflect.get(globalThis, "copied") as string,
          );
          expect(report).toContain(spanBoots);
          expect(report).toContain("Manual Review");
          expect(report).toContain("ReducedChillDuration");
          expect(report).not.toContain("private note");
          await app.evaluate(() => {
            process.env.TEST_BUILD = "";
          });
          await scan(route.pair);
          await expect(view.locator(".verdict")).toContainText(
            "Game build unverified",
          );
          await expect(view.locator(".next-craft")).toHaveCount(0);
          await expect(
            view.getByText("Manual Review", { exact: true }),
          ).toBeVisible();
          expect(await requests()).toBe(0);
        } else {
          await expect(view.getByText(/Your estimate · 75 Ex/)).toBeVisible();
          await panel.getByText(/^Market settings/).click();
          await panel
            .getByRole("combobox", { name: "Entry unit" })
            .selectOption("Div");
          await panel.getByRole("button", { name: "Apply settings" }).click();
          await expect(panel.getByText("75 Ex", { exact: true })).toBeVisible();
          await panel.getByRole("button", { name: "Risk profiles" }).click();
          await expect(limit).toHaveValue("500");
          await expect(
            panel.locator(".risk-row").filter({ has: limit }),
          ).toContainText("2.08 Div");
          await limit.fill("");
          await expect(
            panel.locator(".risk-row").filter({ has: limit }),
          ).not.toContainText("Div");
          await panel.getByRole("button", { name: "Discard" }).click();
          await panel
            .getByRole("button", { name: "Crafting", exact: true })
            .click();
          await expect(
            panel.getByLabel("League", { exact: true }),
          ).toBeDisabled();
          await expect(
            panel.getByLabel("Game version", { exact: true }),
          ).toHaveAttribute("readonly", "");
          await panel
            .getByRole("button", { name: "Currencies", exact: true })
            .click();
          await panel.clock.install();
          expect(await requests()).toBe(0);
          await panel.getByRole("button", { name: "Load from GGG" }).click();
          const refresh = panel.getByRole("button", {
            name: "Refresh from GGG",
          });
          await expect(refresh).toBeDisabled();
          await expect(
            panel.getByText("3.00 Ex", { exact: true }),
          ).toBeVisible();
          expect(await requests()).toBe(1);
          await scan(
            "Item Class: Stackable Currency\nRarity: Currency\nDivine Orb\n--------\nStack Size: 3/10",
          );
          await expect(
            view.getByText("1.00 Div", { exact: true }),
          ).toBeVisible();
          const rows = panel.locator(".rate-row");
          const category = panel.getByLabel("Exchange category");
          await category.selectOption("Lineage Gems");
          await expect(rows).toHaveCount(0);
          await category.selectOption("Currency");
          await expect(rows).toHaveCount(6);
          await panel.getByLabel("Price status").selectOption("Unpriced");
          await expect(rows).toHaveCount(0);
          await panel.getByRole("button", { name: "Clear filters" }).click();
          await expect(rows).toHaveCount(6);

          const units = panel.getByRole("group", { name: "Show prices in" });
          await units.getByRole("button", { name: "Ex", exact: true }).click();
          await expect(rows.first().locator("b")).toHaveText("240.00 Ex");
          await expect(panel.getByText(/Market settings · Div/)).toBeVisible();
          await units.getByRole("button", { name: "Div", exact: true }).click();
          await expect(rows.first().locator("b")).toHaveText("1.00 Div");
          const searchBox = await panel.getByRole("searchbox").boundingBox();
          const groupBox = await panel
            .getByRole("button", { name: "Essentials" })
            .boundingBox();
          expect(groupBox?.height).toBe(searchBox?.height);
          expect(groupBox?.y).toBe(searchBox?.y);
          await expect(rows.first().locator("strong")).toHaveText("Divine Orb");
          await rows.first().locator("summary").click();
          await rows.first().getByLabel("Pin group").selectOption("0");
          await expect(rows.first().locator("strong")).toHaveText(
            "Exalted Orb",
          );
          await expect(rows.first().locator("summary span")).toHaveText("203");
          await rows.nth(1).locator("summary").click();
          await expect(rows.nth(1)).toContainText("Hour ending");
          await expect(rows.nth(1)).toContainText("Thin");
          const leagues = panel.getByLabel("Saved exchange league");
          await expect(leagues.locator("option")).toHaveCount(2);
          await leagues.selectOption("Standard");
          await expect(
            view.getByText(/Manual Review · Unverified league Standard/),
          ).toBeVisible();
          await scan(
            "Item Class: Stackable Currency\nRarity: Currency\nDivine Orb\n--------\nStack Size: 3/10",
          );
          await expect(
            view.getByText(/Manual Review · Unverified league Standard/),
          ).toBeVisible();
          await expect(panel.getByText(/2 items saved · 1 pair/)).toBeVisible();
          await expect(
            panel
              .locator(".rate-row")
              .filter({ hasText: "Orb of Augmentation" })
              .getByText("0.01 Div", { exact: true }),
          ).toHaveCount(0);
          await leagues.selectOption("Conquerors of Wraeclast");
          await expect(
            panel.getByText(/3 items saved · 2 pairs/),
          ).toBeVisible();
          expect(await requests()).toBe(1);
          // Standard has no manual Divine override. Exercise the stale provider rate.
          await leagues.selectOption("Standard");
          await panel.clock.fastForward(3601000);
          await expect(refresh).toBeEnabled();
          await expect(panel.getByText(/Stale prices/).first()).toBeVisible();
          await panel
            .getByRole("button", { name: "Crafting", exact: true })
            .click();
          await panel.getByLabel("Value", { exact: true }).fill("100");
          await panel
            .getByRole("combobox", { name: "Currency", exact: true })
            .selectOption("Ex");
          await panel.getByRole("button", { name: "Save observation" }).click();
          await expect(panel.getByText("1 Div", { exact: true })).toBeVisible();
          await expect(
            panel.getByText(/Converted values use the saved/),
          ).toBeVisible();
          await panel
            .getByRole("button", { name: "Currencies", exact: true })
            .click();
          await leagues.selectOption("Conquerors of Wraeclast");
          await panel.evaluate(() => window.dispatchEvent(new Event("online")));
          await scan(route.start);
          await scan(route.fast);
          await expect(
            view.getByText("Possible step · Augmentation"),
          ).toBeVisible();
          expect(await requests()).toBe(1);
          await app.evaluate(() => {
            const original = Date.now;
            Date.now = () => original() + 3601000;
          });
          await refresh.click();
          await expect(panel.getByText(/Refresh failed/).first()).toBeVisible();
          await expect(refresh).toBeDisabled();
          expect(await requests()).toBe(2);
          await panel.clock.fastForward(7202000);
          await expect(refresh).toBeEnabled();
          expect(await requests()).toBe(2);
          const delay = () =>
            app.evaluate(() => Reflect.set(globalThis, "hold", true));
          const fail = () =>
            app.evaluate(() =>
              (Reflect.get(globalThis, "fail") as () => void)(),
            );
          await delay();
          await scan(route.start);
          await expect(view.getByText(/Preliminary/)).toBeVisible();
          await scan(route.fast);
          await expect(view.locator(".verdict")).toBeVisible();
          await fail();
          await expect(view.getByText(/Local evaluation failed/)).toHaveCount(
            0,
          );
          await delay();
          await scan(route.start);
          await expect(view.getByText(/Preliminary/)).toBeVisible();
          await fail();
          await expect(view.getByText(/Local evaluation failed/)).toBeVisible();
        }
      } finally {
        await app.close();
      }
    }
    const offline = await launch(true);
    try {
      const view = await offline.firstWindow();
      const next = offline.waitForEvent("window");
      await view.getByRole("button", { name: "Settings" }).last().click();
      const panel = await next;
      await panel
        .getByRole("button", { name: "Currencies", exact: true })
        .click();
      await expect(panel.getByText(/Stale prices/).first()).toBeVisible();
      await panel
        .getByRole("group", { name: "Show prices in" })
        .getByRole("button", { name: "Div", exact: true })
        .click();
      await expect(
        panel
          .locator(".rate-row")
          .filter({ hasText: "Orb of Augmentation" })
          .getByText("0.01 Div", { exact: true }),
      ).toBeVisible();
      await expect(
        panel.getByRole("button", { name: "Refresh from GGG" }),
      ).toBeDisabled();
      await panel.getByText(/^Market settings/).click();
      const version = panel.getByLabel("Game version", { exact: true });
      await expect(version).toHaveValue("1.0.0c");
      await expect(version).toHaveAttribute("readonly", "");
      const selector = panel.getByLabel("League", { exact: true });
      await expect(selector.locator("option")).toHaveCount(2);
      await selector.selectOption("Standard");
      await panel.getByRole("button", { name: "Apply settings" }).click();
      await expect(
        panel
          .locator(".rate-row")
          .filter({ hasText: "Orb of Augmentation" })
          .getByText("0.01 Div", { exact: true }),
      ).toHaveCount(0);
      await panel
        .getByLabel("Saved exchange league")
        .selectOption("Conquerors of Wraeclast");
      await expect(
        panel
          .locator(".rate-row")
          .filter({ hasText: "Orb of Augmentation" })
          .getByText("0.01 Div", { exact: true }),
      ).toBeVisible();
      expect(
        await offline.evaluate(
          () => Reflect.get(globalThis, "requests") as number,
        ),
      ).toBe(0);
    } finally {
      await offline.close();
    }
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 3 });
  }
});
test("Workbench captures confirmed costs, corrections, pending steps and restart @e2e", async ({}, info) => {
  const home = await mkdtemp(join(tmpdir(), "savant-bench-"));
  try {
    await fixtureClient(home);
    for (const restart of [false, true]) {
      const app = await _electron.launch({
        args: [home],
        env: { ...process.env, LOCALAPPDATA: home, TEST_BUILD: "yes" },
      });
      try {
        const view = await app.firstWindow();
        const next = app.waitForEvent("window");
        await view.getByRole("button", { name: "Workbench" }).click();
        const panel = await next;
        const overlayVisible = () =>
          app.evaluate(({ BrowserWindow }) =>
            BrowserWindow.getAllWindows().some(
              (w) => !w.isFocusable() && w.isVisible(),
            ),
          );
        await expect.poll(overlayVisible).toBe(false);
        await expect(
          panel.getByRole("heading", { name: "Crafting Workbench" }),
        ).toBeVisible();
        const click = (name: string) =>
          panel.getByRole("button", { name, exact: true }).click();
        await panel.getByText("Paste equipment", { exact: true }).click();
        await click("Session");
        const paste = async (item: string) => {
          await click("Overview");
          await panel.getByLabel("Paste item text").fill(item);
          await click("Inspect pasted item");
          await expect(panel.getByLabel("Paste item text")).toHaveValue("");
          await click("Session");
        };
        if (!restart) {
          await paste(route.start);
          await click("Start session");
          await expect(panel.getByText("History · 0")).toBeVisible();
          await paste(route.start);
          await expect(panel.getByText("Review change")).toHaveCount(0);
          await paste(spanBoots);
          await expect(
            panel.getByText(/Latest scan is separate/),
          ).toBeVisible();
          await expect(panel.locator(".pending")).toHaveCount(0);
          await paste(route.fast);
          await expect(panel.locator(".pending")).toBeVisible();
          await click("Reset craft");
          await click("Confirm reset");
          await expect(panel.getByText(/Session archived/)).toBeVisible();
          await expect(panel.locator(".pending")).toHaveCount(0);
          await paste(route.start);
          await click("Start session");
          await paste(route.fast);
          await expect(panel.locator(".currency-tags")).toContainText(
            "Orb of Transmutation",
          );
          const field = panel.getByLabel("Actual currency");
          await field.fill("sin nec");
          await field.press("Enter");
          await expect(field).toHaveValue("");
          await field.fill("rib");
          await panel
            .getByRole("button", { name: "Preserved Rib", exact: true })
            .click();
          await field.fill("exalted orb");
          await panel
            .getByRole("button", { name: "Exalted Orb", exact: true })
            .click();
          await expect(panel.locator(".currency-tags > span")).toHaveCount(4);
          await panel.getByLabel("Quantity of Orb of Transmutation").fill("2");
          await panel.getByLabel("Quantity of Orb of Transmutation").fill("1");
          for (const n of [
            "Exalted Orb",
            "Preserved Rib",
            "Omen of Sinistral Necromancy",
          ])
            await panel
              .getByRole("button", { name: "Remove " + n, exact: true })
              .click();
          await expect(panel.locator(".currency-tags > span")).toHaveCount(1);
          await panel.getByLabel("Total cost (Ex)", { exact: true }).fill("5");
          await click("Confirm craft");
          await expect(panel.locator(".totals")).toContainText("145 Ex");
          await click("Correct cost");
          await panel.getByLabel("Corrected total (Ex)").fill("3");
          await click("Apply cost");
          await expect(panel.locator(".totals")).toContainText("147 Ex");
          await paste(route.pair);
          await expect(panel.locator(".currency-tags")).toContainText(
            "Orb of Augmentation",
          );
          await click("Item prices");
          await click("Use latest scan");
          await panel.getByLabel("Value", { exact: true }).fill("45");
          await click("Save observation");
          await click("Session");
          await expect(panel.locator(".pending .scan").last()).toContainText(
            "45 Ex",
          );
          await panel.screenshot({ path: info.outputPath("bench.png") });
        } else {
          await expect(panel.locator(".currency-tags")).toContainText(
            "Orb of Augmentation",
          );
          await expect(panel.locator(".totals")).toContainText("147 Ex");
          await expect(panel.locator(".pending .scan").last()).toContainText(
            "45 Ex",
          );
          await click("Confirm craft");
          await expect(panel.locator(".totals")).toContainText("Unknown");
          await paste(route.hit);
          await expect(panel.locator(".currency-tags")).toContainText(
            "Regal Orb",
          );
          // Closing must work while the previous command is still repricing.
          await app.evaluate(() => Reflect.set(globalThis, "hold", true));
          await click("Confirm craft");
          await expect(panel.locator(".event").first()).toContainText(
            "success",
          );
          await panel.getByText("Finish session").click();
          await panel
            .getByLabel("Stop reason or disposition")
            .fill("Goal reached");
          await click("Close session");
          await expect(panel.getByText("Closed · Goal reached")).toBeVisible();
          await app.evaluate(() =>
            (Reflect.get(globalThis, "fail") as () => void)(),
          );
          await expect(panel.locator(".event-change").last()).toContainText(
            "Movement Speed",
          );
          await panel.screenshot({ path: info.outputPath("closed.png") });
          await click("Edit step 3");
          await click("Remove Orb of Augmentation");
          const input = panel.getByLabel("Actual currency");
          await input.fill("greater aug");
          await input.press("Enter");
          await panel.getByLabel("Total cost (Ex)", { exact: true }).fill("9");
          await panel.getByLabel(/I verified this is the same item/).check();
          await click("Save changes");
          await expect(
            panel
              .locator(".event-step")
              .filter({ hasText: "Greater Orb of Augmentation" }),
          ).toHaveCount(1);
          await expect(panel.locator(".totals")).toContainText("12 Ex");
          await expect(panel.getByText("Closed · Goal reached")).toBeVisible();
          await paste(
            trail.slice(0, trail.lastIndexOf("{ Desecrated")) +
              "Desecrated Suffix",
          );
          await click("Start session");
          await paste(trail);
          await click("Omen of Abyssal Echoes");
          await expect(
            panel.getByLabel("Total cost (Ex)", { exact: true }),
          ).toBeVisible();
          await click("Free · 0 Ex");
          await panel.getByLabel(/I verified this is the same item/).check();
          await click("Confirm reveal");
          await expect(panel.locator(".event").first()).toContainText(
            "Reveal desecrated suffix · Free",
          );
        }
        expect(await overlayVisible()).toBe(false);
        await app.evaluate(({ BrowserWindow }) =>
          BrowserWindow.getAllWindows()
            .find((w) => w.isFocusable())
            ?.close(),
        );
        await expect
          .poll(() =>
            app.evaluate(({ BrowserWindow }) =>
              BrowserWindow.getAllWindows().some((w) => w.isVisible()),
            ),
          )
          .toBe(false);
      } finally {
        await app.close();
      }
    }
  } finally {
    await rm(home, { recursive: true, force: true, maxRetries: 3 });
  }
});

test("reviewed builds change Workbench fit and simulation defaults on restart @e2e", async () => {
  const home = await mkdtemp(join(tmpdir(), "build-fit-"));
  try {
    await fixtureClient(home);
    const dir = join(home, "PoE2Savant");
    await mkdir(dir, { recursive: true });
    const file = (id: string) => join(dir, "knowledge-" + id + ".json");
    const launch = () =>
      _electron.launch({
        args: [home],
        env: { ...process.env, LOCALAPPDATA: home, TEST_BUILD: "yes" },
      });
    await writeFile(file("export-request"), "");
    const first = await launch();
    try {
      await (
        await first.firstWindow()
      )
        .getByRole("button", { name: "Workbench" })
        .waitFor();
    } finally {
      await first.close();
    }
    const {
      build: gameBuild,
      patch,
      parent,
    } = z
      .object({ build: z.string(), patch: z.string(), parent: z.string() })
      .parse(JSON.parse(await readFile(file("status"), "utf8")));
    const rows = z
      .array(z.unknown())
      .parse(JSON.parse(await readFile(file("export"), "utf8")));
    rows.push(
      { kind: "currency", id: "dust", name: "Dawn Dust", requires: [] },
      { kind: "currency", id: "moon", name: "Moon Coin", requires: [] },
    );
    const renamed = route.pair.replace("Rough Greaves", "Stone Treads");
    for (const row of rows) {
      if (
        z
          .object({ kind: z.literal("base"), name: z.literal("Rough Greaves") })
          .safeParse(row).success
      )
        Object.assign(row as object, { label: "Stone Treads" });
      if (
        z
          .object({ kind: z.literal("currency"), name: z.literal("Regal Orb") })
          .safeParse(row).success
      )
        Object.assign(row as object, { label: "Crown Token" });
    }
    const examples = buildSamples();
    const archetype = examples.find((r) => r.kind === "archetype")!;
    archetype.slots[0]!.preferences[1] = {
      all: [{ group: "ColdResistance", minimum: 10 }],
      weight: 4,
    };
    const retired = z.object({ id: z.string() }).parse(
      rows.find(
        (row) =>
          z
            .object({
              kind: z.literal("currency"),
              name: z.literal("Greater Essence of the Body"),
            })
            .safeParse(row).success,
      ),
    );
    const body = JSON.stringify([...rows, ...examples]);
    const digest = (s: string) => createHash("sha256").update(s).digest("hex");
    const review = JSON.stringify({
      build: gameBuild,
      patch,
      parent,
      source: "https://example.org/fixture",
      checked: "2026-12-19",
      verified: true,
      permission: "private-local",
      remove: [{ id: retired.id, reason: "removed" }],
      replacement: digest(body),
    });
    await writeFile(file("replacement"), body);
    await writeFile(file("review"), review);
    await writeFile(file("approval"), digest(review));
    const app = await launch();
    try {
      const view = await app.firstWindow();
      const next = app.waitForEvent("window");
      await view.getByRole("button", { name: "Workbench" }).click();
      const panel = await next;
      await panel.getByText("Paste equipment", { exact: true }).click();
      await panel.getByLabel("Paste item text").fill(renamed);
      await panel.getByRole("button", { name: "Inspect pasted item" }).click();
      await panel.getByText(/Build fit .*2 eligible/).click();
      await expect(panel.getByText("Echo runner")).toBeVisible();
      await expect
        .poll(
          async () =>
            !!(await panel.evaluate(() => window.savant.bench())).next,
        )
        .toBe(true);
      const desktop = await panel.evaluate(() => window.savant.bench());
      expect(desktop.latest?.item.baseId).toBe("base:Boots:Rough Greaves");
      expect(
        desktop.advice?.rows.find((r) => r.actionId === "action:regal")?.label,
      ).toBe("Crown Token");
      const market = await panel.evaluate(() =>
        window.savant.market({ op: "pin" }),
      );
      const script = join(home, "headless.cjs");
      const bundle = await build({
        entryPoints: ["test/headlessProbe.ts"],
        platform: "node",
        bundle: true,
        metafile: true,
        outfile: script,
      });
      expect(
        Object.keys(bundle.metafile.inputs).filter((p) =>
          /node_modules\/(react|electron)\//.test(p),
        ),
      ).toEqual([]);
      const output = execFileSync(process.execPath, [script], {
        cwd: home,
        env: { ...process.env, LOCALAPPDATA: home },
        encoding: "utf8",
        input: JSON.stringify({
          market,
          text: renamed,

          scanId: desktop.next!.scanId,
        }),
      });
      expect(desktop.rollView!.unavailable).toContain(
        "Greater Essence of the Body",
      );
      const routes = rankNext(
        desktop.rollView!,
        desktop.advice!,
        desktop.next!,
      );
      expect(routes.options.length).toBeGreaterThan(0);
      expect(JSON.parse(output) as unknown).toEqual(
        JSON.parse(
          JSON.stringify({
            routes,
            advice: desktop.advice,
            excluded: desktop.rollView!.unavailable,
            report: desktop.report,
            decision: desktop.latest!.decision,
          }),
        ) as unknown,
      );
      await panel
        .getByRole("button", { name: "Simulation", exact: true })
        .click();
      await expect(panel.getByLabel("Target modifier")).toHaveValue(
        "ColdResistance",
      );
      await panel
        .getByRole("button", { name: "Currencies", exact: true })
        .click();
      await panel.getByRole("button", { name: "Bulk import" }).click();
      await panel
        .getByLabel("Price rows")
        .fill(
          "Dawn Dust,3,Ex\nMoon Coin,0.5,Dawn Dust\nCrown Token,4,Moon Coin",
        );
      await panel.getByRole("button", { name: "Import 3 prices" }).click();
      await panel.getByText(/^Market settings/).click();
      await panel.getByLabel("Accounting currency").selectOption("moon");
      await panel.getByLabel("Display currency").selectOption("dust");
      await panel.getByRole("button", { name: "Apply settings" }).click();
      await expect(
        panel
          .locator(".rate-row")
          .filter({ hasText: "Crown Token" })
          .locator("b"),
      ).toHaveText("2.00 Dawn Dust");
      await expect
        .poll(
          async () =>
            (await panel.evaluate(() => window.savant.bench())).latest?.policy
              .investment,
        )
        .toBe(100);
    } finally {
      await app.close();
    }
  } finally {
    await rm(home, { recursive: true, force: true, maxRetries: 3 });
  }
});
test("desktop resolves a reviewed league at restart and blocks tampered rules @e2e", async () => {
  const home = await mkdtemp(join(tmpdir(), "release-"));
  try {
    await fixtureClient(home);
    const dir = join(home, "PoE2Savant");
    await mkdir(dir, { recursive: true });
    for (const [sequence, league, build, installed, tamper] of [
      [1, "Offline league", "27491293", "27491293", false],
      [2, "Another league", "27491293", "27491293", false],
      [3, "Another league", "27491294", "27491293", false],
      [3, "Another league", "27491294", "27491294", false],
      [3, "Another league", "27491294", "27491294", true],
    ] as const) {
      const approved = installed === build && !tamper;
      const manifest = JSON.stringify({
        ...baseline.game,
        league,
        build,
        sequence,
        knowledge: baseline.knowledge,
        capabilities: baseline.capabilities,
        source: "https://example.org/review",
        checked: "2026-12-17",
        permission: "private-local",
        verified: true,
      });
      await writeFile(
        join(dir, "release-approval.sha256"),
        createHash("sha256").update(manifest).digest("hex"),
      );

      await writeFile(
        join(dir, "release.json"),
        tamper ? manifest + " " : manifest,
      );
      const app = await _electron.launch({
        args: [home],
        env: { ...process.env, LOCALAPPDATA: home, TEST_BUILD: installed },
      });
      try {
        const view = await app.firstWindow();
        const next = app.waitForEvent("window");
        await view.getByRole("button", { name: "Workbench" }).click();
        const panel = await next;
        await panel.getByText("Paste equipment", { exact: true }).click();
        await panel.getByLabel("Paste item text").fill(route.pair);
        await panel
          .getByRole("button", { name: "Inspect pasted item" })
          .click();
        await expect
          .poll(
            async () =>
              !!(await panel.evaluate(() => window.savant.bench())).latest,
          )
          .toBe(true);
        const data = await panel.evaluate(() => window.savant.bench());
        expect(await panel.evaluate(() => window.savant.release.blocked)).toBe(
          !approved,
        );
        if (approved) {
          expect(data.latest?.context?.league).toBe(league);
          expect(data.latest?.context?.build).toBe(build);
          expect(data.next).toBeDefined();
          expect(data.rollView?.input?.league).toBe(league);
        } else {
          expect(data.latest?.decision.verdict).toBe("Manual Review");
          expect(data.next).toBeUndefined();
          expect(
            (await panel.evaluate(() => window.savant.market({ op: "pin" })))
              .compatible,
          ).toBe(false);
        }
      } finally {
        await app.close();
      }
    }
  } finally {
    await rm(home, { recursive: true, force: true, maxRetries: 3 });
  }
});
async function fixtureClient(root: string) {
  await cp("assets", join(root, "assets"), { recursive: true });
  await cp("dist", join(root, "dist"), { recursive: true });
  await cp("package.json", join(root, "package.json"));
  // Only this temporary build replaces the OS boundary. No game input or clipboard access.
  await build({
    entryPoints: ["src/main.ts"],
    bundle: true,
    platform: "node",
    format: "esm",
    external: ["electron"],
    outfile: join(root, "dist/main.js"),
    plugins: [
      {
        name: "fixture",
        setup(b) {
          b.onLoad({ filter: /preferences\.ts$/ }, async ({ path }) => ({
            loader: "ts",
            contents: (await readFile(path, "utf8")).replace(
              'row?.league ?? ""',
              'row?.league ?? "Conquerors of Wraeclast"',
            ),
          }));
          b.onLoad({ filter: /gameVersion\.ts$/ }, () => ({
            contents:
              'export async function detectGame(){return process.env.TEST_BUILD?{version:"1.0.0c",patch:"1.0",build:process.env.TEST_BUILD==="yes"?"27491293":process.env.TEST_BUILD}:undefined}',
          }));
          b.onLoad({ filter: /market\.ts$/ }, async ({ path }) => ({
            loader: "ts",
            contents: (await readFile(path, "utf8")).replace(
              /async function readActive\([^{}]*\)\s*\{/,
              (match) =>
                match +
                `
if(globalThis.hold){
globalThis.hold=false;
await new Promise((_,reject)=>{globalThis.fail=()=>reject(Error("test"))});
}
`,
            ),
          }));
          b.onLoad({ filter: /[\\/]windows\.ts$/ }, () => ({
            resolveDir: resolve("src"),
            contents: `
import {clipboard,shell} from "electron"
globalThis.requests=0
globalThis.fetch=async()=>{
 globalThis.requests++;
 if(globalThis.requests>1)return new Response(null,{status:429,headers:{"retry-after":"7200"}})
 const currency="Metadata/Items/Currency/Currency"
const ex=currency+"AddModToRare"
const digest=(next_change_id)=>({next_change_id,markets:[["ModValues",200],["AddModToMagic",3],["ModValues",100,"Standard"],["ModValues",5,"Private (PL12345)"]].map(([key,n,league="Conquerors of Wraeclast"])=>({league,market_pair:[currency+key,ex],volume_traded:{[currency+key]:1,[ex]:n}}))});return Response.json(digest(Math.floor(Date.now()/3600000)*3600))
}
shell.openExternal=async(url)=>{globalThis.opened=url}
clipboard.writeText=async(text)=>{globalThis.copied=text}
import {parseScan as parseItem} from "./scanPrice"
export function shortcuts(win,report,toggle){
globalThis.toggleOverlay=toggle
globalThis.fixture=(text)=>{report({status:"Reading"});report(parseItem(text))}
return {capture:()=>true,bind:()=>true,active:()=>"",toggleAvailable:true,close:()=>{}}
}`,
          }));
        },
      },
    ],
  });
}
