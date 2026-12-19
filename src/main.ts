import "./startupRelease";
import { captureService } from "./captureService";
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
  let generation = 0;
  const createService = () =>
    captureService(
      runtime.evidenceHome,
      workerRoot,
      (cb) => keys?.capture(cb) ?? false,
      () => runtime.captureContext(),
      () => {
        void update().catch(() => {});
      },
    );
  let service = createService();
  let switching = false;
  async function update(command?: unknown) {
    if (switching) return;
    const ticket = ++generation;
    const result = await service.request(command);
    if (ticket !== generation || quitting) return;
    runtime.acceptCaptures(result);
    if (
      !result.busy &&
      (command === undefined ||
        (command && typeof command === "object" && !("enable" in command)))
    )
      runtime.refreshEstimate();
    studio.publish();
  }
  function read() {
    const s = runtime.read();
    s.settings.warning = warning;

    return s;
  }
  const studio: ReturnType<typeof studioHost> = studioHost(
    import.meta.dirname,
    icon,
    read,
    async (cmd, live) => {
      if (!runtime.permits(cmd.op) || (switching && cmd.op !== "read"))
        return {
          ok: false,
          code: "unsupported",
          message: "Capability unavailable for this release.",
        };
      if (cmd.op === "activate") {
        const before = runtime.read();
        if (
          cmd.token !== before.token ||
          !before.review?.approved ||
          before.review.digest !== cmd.digest
        )
          throw Error("Stale");
        switching = true;
        generation++;
        service.stop();
        try {
          return await runtime.dispatch(cmd, live);
        } finally {
          service = createService();
          switching = false;
          studio.publish();
        }
      }
      if (cmd.op === "capture") {
        if (cmd.token !== runtime.read().token || !live()) throw Error("Stale");
        await update(cmd.command ?? undefined);
        return { ok: true, state: read() };
      }
      if (cmd.op === "read") return { ok: true, state: read() };
      if (cmd.op === "preview" && cmd.token === runtime.read().token) {
        studio.preview();
        return { ok: true, state: read() };
      }
      if (cmd.op !== "settings") {
        const reply = await runtime.dispatch(cmd, live);
        return reply.ok ? { ok: true, state: read() } : reply;
      }
      if (cmd.shortcut && !runtime.permits("inspect"))
        return {
          ok: false,
          code: "unsupported",
          message: "Inspection is unavailable.",
        };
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
        if (result?.status === "Item" && runtime.permits("inspect")) {
          studio.overlay().hide();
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
        } else {
          studio.overlay().hide();
          void runtime
            .dispatch(
              { version: 1, op: "cancel", token: runtime.read().token },
              () => !quitting,
            )
            .catch(() => {});
        }
      },
      runtime.acquisition,
    );
    const saved = runtime.read().settings.shortcut;
    if (saved && runtime.permits("inspect") && !keys.bind(saved, () => {}))
      warning =
        "Saved shortcut unavailable. Use paste or select a new shortcut.";
  }
  app.on("before-quit", (event) => {
    if (storageClosed) return;
    event.preventDefault();
    if (quitting) return;
    quitting = true;
    service.stop();
    keys?.close();
    studio.dispose();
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
