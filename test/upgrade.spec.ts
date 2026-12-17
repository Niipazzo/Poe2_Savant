import { test, expect, _electron } from "@playwright/test";
import {
  cp,
  mkdir,
  mkdtemp,
  rename,
  rm,
  writeFile,
  readFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { openPreferences } from "../src/preferences";
import { openStorage } from "../src/storage";

test("compatible upgrade and relocation preserve local data @e2e", async () => {
  const root = await mkdtemp(join(tmpdir(), "savant-upgrade-"));
  const home = join(root, "PoE2Savant");
  const install = join(root, "original");
  const moved = join(root, "moved");
  const prefsPath = join(home, "savant.sqlite");
  const open = () =>
    openStorage(
      join(home, "knowledge.sqlite"),
      resolve("dist/storage-worker.js"),
    );
  const observation = {
    kind: "observation" as const,
    id: "private",
    text: "personal modifier",
    item: "Ring",
    values: [2],
    at: 30,
  };
  const launch = async (path: string) => {
    const app = await _electron.launch({
      args: [path],
      env: { ...process.env, LOCALAPPDATA: root },
    });
    try {
      const requests: string[] = [];
      app.context().on("request", (r) => {
        if (/^https?:/.test(r.url())) requests.push(r.url());
      });
      const preview = await app.firstWindow();
      await expect(preview.getByText("Ready to inspect")).toBeVisible();
      await expect(preview.locator("main")).toHaveCSS("font-size", "16px");
      expect(requests).toEqual([]);
    } finally {
      await app.close();
    }
  };
  try {
    await cp("dist", join(install, "dist"), { recursive: true });
    await cp("assets", join(install, "assets"), { recursive: true });
    for (const pkg of ["koffi", "@koromix/koffi-win32-x64"]) {
      await cp(join("node_modules", pkg), join(install, "node_modules", pkg), {
        recursive: true,
      });
    }
    const manifest = join(install, "package.json");
    await cp("package.json", manifest);
    await mkdir(home);
    const prefs = openPreferences(prefsPath);
    prefs.save({ size: "Large", corner: "Bottom left" });
    prefs.close();
    const previous = await readFile(prefsPath);
    await launch(install);
    const db = await open();
    try {
      await db.save([observation]);
    } finally {
      await db.close();
    }
    await writeFile(
      manifest,
      JSON.stringify({
        name: "poe2-savant",
        version: "0.1.1",
        main: "dist/main.js",
        type: "module",
      }),
    );
    await launch(install);
    await rename(install, moved);
    await launch(moved);
    expect(await readFile(prefsPath)).toEqual(previous);
    const reopened = await open();
    try {
      expect(await reopened.get("observation", "private")).toEqual(observation);
    } finally {
      await reopened.close();
    }
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 3 });
  }
});
