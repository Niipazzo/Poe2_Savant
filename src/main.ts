import "./startupRelease";
import { shortcuts } from "./windows";
import { studioHost } from "../apps/desktop";
import { createRuntime } from "../packages/adapters";
import { replayRoot } from "./replay";
import { app, dialog, Menu, Tray } from "electron";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
async function start() {
  const root = process.env.LOCALAPPDATA;
  if (!root) throw new Error("Local application data unavailable");
  const home = join(root, "PoE2Savant");
  // Electron must know the profile before its ready event, including on first launch.
  mkdirSync(home, { recursive: true });
  app.setPath("userData", home);
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }
  await app.whenReady();
  const workerRoot = app.isPackaged
    ? join(process.resourcesPath, "app.asar.unpacked", "dist")
    : import.meta.dirname;
  const icon = join(app.getAppPath(), "assets", "tray.png");
  let storageClosed = false;
  let quitting = false;

  let keys: ReturnType<typeof shortcuts> | undefined;
  let warning = "";
  const runtime = await createRuntime(root, workerRoot, replayRoot(root), () =>
    studio.publish(),
  );
  const studio: ReturnType<typeof studioHost> = studioHost(
    import.meta.dirname,
    icon,
    () => {
      const s = runtime.read();
      s.settings.warning = warning;
      return s;
    },
    async (cmd, live) => {
      if (cmd.op === "preview" && cmd.token === runtime.read().token) {
        studio.preview();
        return { ok: true, state: runtime.read() };
      }
      if (cmd.op !== "settings") return runtime.dispatch(cmd, live);
      const old = keys?.active() ?? "";
      if (
        (!keys && cmd.shortcut) ||
        (keys && !keys.bind(cmd.shortcut, () => {}))
      )
        return {
          ok: false,
          code: "unavailable",
          message: "Shortcut unavailable. Paste remains available.",
        };
      let saved = false;
      try {
        const reply = await runtime.dispatch(cmd, live);
        saved = reply.ok;
        if (saved) {
          warning = "";
          studio.publish();
        }
        return reply;
      } finally {
        if (!saved) keys?.bind(old, () => {});
      }
    },
  );
  if (!replayRoot(root)) {
    keys = shortcuts(
      studio.overlay(),
      (result) => {
        if (result.status === "Item") {
          void runtime
            .dispatch(
              { version: 1, op: "inspect", text: result.itemText },
              () => !quitting && !!keys?.active(),
              "game",
            )
            .then((reply) => {
              if (reply.ok && !quitting) studio.preview();
            })
            .catch(() => {});
        }
      },
      runtime.acquisition,
    );
    const saved = runtime.read().settings.shortcut;
    if (saved && !keys.bind(saved, () => {}))
      warning =
        "Saved shortcut unavailable. Use paste or select a new shortcut.";
  }
  app.on("before-quit", (event) => {
    if (storageClosed) return;
    event.preventDefault();
    if (quitting) return;
    quitting = true;
    keys?.close();
    void runtime
      .close()
      .catch(() =>
        dialog.showErrorBox(
          "PoE2 Savant",
          "Could not close local storage cleanly.",
        ),
      )
      .finally(() => {
        storageClosed = true;
        app.quit();
      });
  });
  app.on("window-all-closed", () => {});
  app.on("second-instance", studio.open);
  const tray = new Tray(icon);
  tray.setToolTip("PoE2 Savant");
  tray.on("click", studio.open);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Open Savant", click: studio.open },
      { label: "Quit", click: () => app.quit() },
    ]),
  );
  app.once("will-quit", () => {
    tray.destroy();
  });
  studio.open();
}
start().catch(() => {
  dialog.showErrorBox(
    "PoE2 Savant",
    "Could not open the desktop app. Check your local data folder and use a compatible Savant version.",
  );
  app.exit(1);
});
