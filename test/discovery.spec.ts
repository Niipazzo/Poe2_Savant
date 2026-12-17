import { test, expect, _electron } from "@playwright/test";
import { build } from "esbuild";
import { mkdtemp, cp, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { rare, trap, waystone, route } from "./item-samples";

test("discovery, distinct confirmation and restart @e2e", async () => {
  const root = await mkdtemp(join(tmpdir(), "savant-discovery-"));
  try {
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
            b.onLoad({ filter: /[\\/]windows\.ts$/ }, () => ({
              resolveDir: resolve("src"),
              contents: `
import {clipboard} from "electron"
clipboard.writeText=async(text)=>{globalThis.copied=text}
import {parseItem} from "./parser"
export function shortcuts(win,report,toggle){
globalThis.toggleOverlay=toggle
globalThis.fixture=(text)=>{report({status:"Reading"});report(parseItem(text))}
return {bind:()=>true,active:()=>"",toggleAvailable:true,close:()=>{}}
}`,
            }));
          },
        },
      ],
    });
    const launch = () =>
      _electron.launch({
        args: [root],
        env: { ...process.env, LOCALAPPDATA: root },
      });
    for (const restart of [false, true]) {
      const app = await launch();
      try {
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
        await scan(rare);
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
            [route.start, "Use Orb of Transmutation"],
            [route.fast, "Use Orb of Augmentation"],
            [route.pair, "Use Regal Orb"],
            [route.hit, "Stop · Target met"],
            [route.pair, "Use Regal Orb"],
            [route.miss, "Stop · Partial result"],
            [route.weak, "Stop · Target missed"],
          ] as const) {
            await scan(text);
            await expect(
              view.getByText(heading, { exact: true }),
            ).toBeVisible();
          }
          await view.getByText("Actions and evidence").click();
          await expect(view.getByText(/Reference patch 0\.5\.5/)).toBeVisible();
          await scan(route.start + "\nPatch: 9.0");
          await expect(view.getByText("Unverified patch 9.0.")).toBeVisible();
          await view.getByText("Actions and evidence").click();
          await expect(
            view.getByText("Reference patch 0.5.5 · Scanned patch 9.0"),
          ).toBeVisible();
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
      } finally {
        await app.close();
      }
    }
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 3 });
  }
});
