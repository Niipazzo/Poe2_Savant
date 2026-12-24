import "./startupRelease";
import { noSuggestion, quickAdvice } from "./quickScan";
import { captureService } from "./captureService";
import { shortcuts } from "./windows";
import { studioHost } from "../apps/desktop";
import { createRuntime } from "../packages/adapters";
import { replayRoot } from "./replay";
import { localIcons } from "../apps/desktop/localIcons";
import { app, dialog, Menu, Tray, protocol } from "electron";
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
  protocol.handle("savant-icon", localIcons(home));
  const workerRoot = app.isPackaged
    ? join(process.resourcesPath, "app.asar.unpacked", "dist")
    : import.meta.dirname;
  const icon = join(app.getAppPath(), "assets", "tray.png");
  let storageClosed = false;
  let quitting = false;

  let keys: ReturnType<typeof shortcuts> | undefined;
  let warning = "";
  let lastScan = "";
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
        void update(undefined, true).catch(() => {
          if (!quitting && !switching)
            studio.notify("Capture failed · Check Capture");
        });
      },
    );
  let service = createService();
  let switching = false;
  async function update(command?: unknown, fromGame = false) {
    if (switching) return;
    const ticket = ++generation;
    const result = await service.request(command);
    if (ticket !== generation || quitting) return;
    runtime.acceptCaptures(result);
    if (fromGame && result.enabled) {
      studio.notify(
        result.busy
          ? "Reading listings…"
          : result.status.includes("failed")
            ? "Capture failed · Check Capture"
            : result.status,
      );
    }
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
    if (lastScan) s.settings.lastScan = lastScan;
    s.settings.warning = [
      warning,
      keys?.unavailable.length
        ? "Unavailable: " + keys.unavailable.join(", ")
        : "",
    ]
      .filter(Boolean)
      .join(" ");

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
    let scanGeneration = 0;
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
      {
        open: studio.open,
        market: studio.market,
        begin() {
          scanGeneration++;
          lastScan = "Reading item…";
          studio.notify(lastScan);
        },
        scan(result) {
          const ticket = ++scanGeneration;
          const live = () =>
            ticket === scanGeneration && !quitting && !switching;
          const show = (text: string) => {
            if (live()) {
              lastScan = new Date().toLocaleTimeString() + " · " + text;
              studio.notify(text);
            }
          };
          if (!live()) return;
          if (result?.status === "Trade") {
            void runtime
              .quickTrade(result)
              .then((price) =>
                show(
                  price === "Price unavailable" || price === "No reliable rate"
                    ? "Item scanned · No reliable price"
                    : price,
                ),
              )
              .catch(() => show("Item scanned · Price lookup failed"));
          } else if (result?.status === "Item" && runtime.permits("inspect")) {
            void runtime
              .dispatch(
                { version: 1, op: "inspect", text: result.itemText },
                live,
                "game",
                (card, blocked) =>
                  show(
                    blocked
                      ? noSuggestion
                      : card
                        ? quickAdvice(card)
                        : "Item scanned · Analysis failed",
                  ),
              )
              .then((reply) => {
                if (!reply.ok) show("Inspection failed · Check app");
              })
              .catch(() => show("Inspection failed · Check app"));
          } else {
            const messages: Partial<
              Record<import("./parser").Inspection["status"], string>
            > = {
              Focus: "Focus Path of Exile 2 · Retry Alt+2",
              Held: "Release Alt+2 and try again",
              Blocked: "Copy blocked · Check key or app permissions",
              Unchanged: "No new copy · Hover item and tap Alt+2",
              Busy: "Clipboard busy · Try again",
              Owner: "Another app replaced the copy",
              Replaced: "Clipboard changed · Try again",
              NoText: "No item text copied",
              NoSequence: "Clipboard detection unavailable",
              Unsupported: "Unsupported item",
              Language: "English item text required",
              Invalid: "Incomplete item text",
              Unverified: "Unrecognized clipboard text",
              Item: "Inspection unavailable · Check knowledge",
            };
            show(
              (result && messages[result.status]) ||
                "Copy failed · Try Ctrl+C and paste",
            );
          }
        },
      },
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
