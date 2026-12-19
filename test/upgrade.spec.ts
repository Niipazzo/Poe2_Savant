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
import {
  activeKey,
  start,
  sessionRows,
  makeSnapshot,
  stage,
  apply,
} from "../src/sessions";
import { route } from "./item-samples";
import { parseItem } from "../src/parser";
import { analyse } from "../src/catalogue";
import { catalogue } from "../src/definitions";
import { guide } from "../src/strategies";
import { presets } from "../src/financial";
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
  const launch = async (path: string, legacy = false) => {
    const app = await _electron.launch({
      args: [path],
      env: { ...process.env, LOCALAPPDATA: root },
    });
    try {
      const requests: string[] = [];
      app.context().on("request", (r) => {
        if (/^https?:/.test(r.url())) requests.push(r.url());
      });
      const find = () =>
        app.windows().find((w) => w.url().endsWith("studio.html"));
      if (!legacy)
        await expect.poll(() => !!find(), { timeout: 30000 }).toBe(true);
      const preview = legacy ? await app.firstWindow() : find()!;
      await expect(
        preview.getByText(legacy ? "Ready to inspect" : "Equipment inspection"),
      ).toBeVisible({ timeout: 30000 });
      expect(requests).toEqual([]);
    } finally {
      await app.close();
    }
  };
  try {
    const baseline = process.env.SAVANT_V1_DIST || process.env.SAVANT_V4_DIST;
    await cp(baseline || "dist", join(install, "dist"), { recursive: true });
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
    await launch(install, !!baseline && !process.env.SAVANT_V1_DIST);
    const snap = (text: string) => {
      const item = parseItem(text);
      if (item.status !== "Item") throw Error();
      return makeSnapshot(
        item,
        guide(item, analyse(item, catalogue)),
        { league: "Test", patch: "", unit: "Ex" },
        presets.Balanced,
        {
          decision: { verdict: "Manual Review", reason: "Test" },
          estimate: null,
        },
        null,
      );
    };
    const started = start(snap(route.start));
    const first = apply(stage(started, snap(route.fast)), {
      op: "confirm",
      explicit: true,
      currency: "Orb of Transmutation",
      quantity: 1,
      cost: 10,
    });
    const corrected = apply(first, { op: "correct", step: 1, cost: 2 });
    const pending = stage(corrected, snap(route.pair));
    const db = await open();
    try {
      await db.save([observation, ...sessionRows(pending)]);
    } finally {
      await db.close();
    }
    // Exercise a copied profile. Keep the pre-upgrade data intact for recovery.
    const original = join(root, "saved-profile");
    await rename(home, original);
    await cp(original, home, { recursive: true });
    const active = await readFile(join(original, "active-knowledge.sqlite"));
    if (baseline) {
      await rename(join(install, "dist"), join(root, "old-dist"));
      await cp("dist", join(install, "dist"), { recursive: true });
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
    expect(await readFile(join(home, "active-knowledge.sqlite"))).toEqual(
      active,
    );
    const reopened = await open();
    try {
      expect(await reopened.get("craft", activeKey)).toEqual(
        sessionRows(pending)[0],
      );
      const closed = apply(apply(pending, { op: "ignore" }), {
        op: "stop",
        reason: "Testing",
      });
      await reopened.save(sessionRows(closed));
      await reopened.save(sessionRows(start(snap(route.start))));
      expect(await reopened.get("craft", closed.id)).toEqual(
        sessionRows(closed)[1],
      );
      expect(await reopened.get("observation", "private")).toEqual(observation);
    } finally {
      await reopened.close();
    }
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 3 });
  }
});
