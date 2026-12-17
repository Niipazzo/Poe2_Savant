import { assessMarket } from "./evaluation";
import { limits } from "./financial";
import type { Guidance } from "./strategies";
import { loadPrices } from "./ninja";
import { ninjaLeague } from "./prices";
import { marketBook, pinItem, readScope } from "./market";
import type { Pin } from "./prices";
import { reference } from "./crafting";
import { guide } from "./strategies";
import { discoveries, tracker } from "./discovery";
import {
  app,
  BrowserWindow,
  dialog,
  clipboard,
  ipcMain,
  Menu,
  screen,
  shell,
  Tray,
} from "electron";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { normalize, openPreferences } from "./preferences";
import { overlaySize, position, trayMenu } from "./desktop";

import { openStorage } from "./storage";

import { analyse } from "./catalogue";
import { loadCatalogue, revision as catalogueRevision } from "./definitions";
import { shortcuts } from "./windows";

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
  const storage = await openStorage(
    join(home, "knowledge.sqlite"),
    join(workerRoot, "storage-worker.js"),
  );
  const book = await loadCatalogue(storage);
  const prefs = openPreferences(join(home, "savant.sqlite"));
  const icon = join(app.getAppPath(), "assets", "tray.png");
  const webPreferences = {
    preload: join(import.meta.dirname, "preload.cjs"),
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
  };
  const overlay = new BrowserWindow({
    ...overlaySize(prefs.read().size),
    icon,
    frame: false,
    transparent: true,
    show: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    focusable: false,
    webPreferences,
  });
  let settings: BrowserWindow | undefined;
  let storageClosed = false;
  let quitting = false;
  function restrict(win: BrowserWindow) {
    win.setMenu(null);
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (
        win === overlay &&
        [reference.currency, reference.modifiers, reference.data].some(
          (source) => source === url,
        )
      ) {
        void shell
          .openExternal(url)
          .catch(() => clipboard.writeText(url).catch(() => undefined));
      }
      return { action: "deny" };
    });
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    win.on("close", (e) => {
      if (!quitting) {
        e.preventDefault();
        win.hide();
      }
    });
  }
  restrict(overlay);
  let expanded = false;
  const arrange = () => {
    const value = prefs.read();
    const size = overlaySize(value.size);
    if (expanded) {
      const area = screen.getPrimaryDisplay().workArea;
      size.width = Math.min(size.width * 2, area.width);
      size.height = Math.min(
        Math.round(size.height * 3.65),
        Math.max(area.height - 48, Math.min(area.height, 440)),
      );
    }
    overlay.setBounds({
      ...size,
      ...position(screen.getPrimaryDisplay().workArea, size, value.corner),
    });
  };
  const show = () => {
    arrange();
    overlay.showInactive();
  };
  const hide = () => overlay.hide();
  const toggle = () => {
    if (!quitting && !overlay.isDestroyed()) {
      if (overlay.isVisible()) hide();
      else show();
    }
  };
  const page = join(import.meta.dirname, "index.html");
  const openSettings = () => {
    if (!settings) {
      const win = new BrowserWindow({
        width: 448,
        height: 620,
        useContentSize: true,
        icon,
        title: "Savant preferences",
        autoHideMenuBar: true,
        resizable: false,
        show: false,
        backgroundColor: "#131719",
        webPreferences,
      });

      settings = win;
      restrict(win);
      win.on("closed", () => {
        settings = undefined;
      });
      void win
        .loadFile(page, { hash: "settings" })
        .then(() => {
          if (!win.isDestroyed()) {
            win.show();
            win.focus();
          }
        })
        .catch(() => {
          if (!win.isDestroyed()) {
            win.destroy();
            dialog.showErrorBox("PoE2 Savant", "Could not open settings.");
          }
        });
      return;
    }
    if (settings.isMinimized()) settings.restore();
    settings.show();
    settings.focus();
  };
  app.on("before-quit", (event) => {
    if (storageClosed) return;
    event.preventDefault();
    if (quitting) return;
    void storage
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
    quitting = true;
  });
  app.on("will-quit", () => {
    prefs.close();
  });
  let scanDetails = "";
  let report = "";
  ipcMain.handle("report:copy", async (event, id: unknown) => {
    if (
      event.sender !== overlay.webContents ||
      event.senderFrame !== overlay.webContents.mainFrame ||
      id !== revision ||
      !report
    )
      return false;
    try {
      await clipboard.writeText(report);
      return true;
    } catch {
      return false;
    }
  });
  let guidance: Guidance | undefined;
  let latest: Pin | null = null;
  let pinned: Pin | null = null;
  let lastSuccess: Pin | null = null;
  function publishLatest() {
    if (settings && !settings.isDestroyed())
      settings.webContents.send(
        "scan:latest",
        lastSuccess ? { id: lastSuccess.id, name: lastSuccess.name } : null,
      );
  }
  const market = marketBook(storage);
  const fetchCurrency = loadPrices(storage);
  let revision = 0;
  let ageTimer: ReturnType<typeof setTimeout> | undefined;
  function refreshEstimate() {
    clearTimeout(ageTimer);
    const token = ++revision;
    report = "";
    if (quitting || overlay.isDestroyed()) return;
    overlay.webContents.send("estimate", null);
    if (!latest) return;
    void market
      .read({ ...prefs.marketScope(), unit: "Ex" }, latest)
      .then((data) => {
        if (token === revision && !quitting && !overlay.isDestroyed()) {
          const profiles = prefs.profiles();
          const policy = limits(profiles);
          const value = assessMarket(data, guidance, policy, Date.now());
          const seen = new Set<string>();
          const observations = data.items
            .filter((r) => !seen.has(r.type) && seen.add(r.type))
            .map((r) => [
              r.type,
              r.original,
              r.currency,
              r.converted,
              new Date(r.at).toISOString(),
            ]);
          report =
            scanDetails +
            "\n" +
            JSON.stringify({
              verdict: value.decision,
              profile: profiles.active,
              limitsEx: policy,
              market: prefs.marketScope(),
              compatible: data.compatible,
              observations,
              bodyEx: data.costs["Essence of the Body"],
              greaterBodyEx: data.costs["Greater Essence of the Body"],
              divineEx: data.exchange,
              pinnedMatches: pinned?.id === data.pin?.id,
            });
          overlay.webContents.send("estimate", { ...value, reportId: token });
          if (value.staleAt !== undefined)
            ageTimer = setTimeout(
              refreshEstimate,
              Math.max(1, value.staleAt - Date.now()),
            );
        }
      })
      .catch(() => {
        /* Local prices are optional. Never keep a stale estimate. */
      });
  }
  ipcMain.handle("financial", (event, input: unknown) => {
    if (
      !settings ||
      settings.isDestroyed() ||
      event.sender !== settings.webContents ||
      event.senderFrame !== settings.webContents.mainFrame
    )
      throw Error("Invalid settings request");
    if (input === undefined) return prefs.profiles();
    const saved = prefs.saveProfiles(input);
    refreshEstimate();
    return saved;
  });
  ipcMain.handle("market", async (event, input: unknown) => {
    if (
      !settings ||
      settings.isDestroyed() ||
      event.sender !== settings.webContents ||
      event.senderFrame !== settings.webContents.mainFrame ||
      !input ||
      typeof input !== "object" ||
      !("op" in input)
    )
      throw Error("Invalid market request");
    if (input.op === "ninja") {
      const feed = await fetchCurrency();
      if (quitting) throw Error("Closing");
      if (feed.prices.length) {
        prefs.setMarketScope({
          league: ninjaLeague,
          patch: "",
          unit: prefs.marketScope().unit,
        });
        refreshEstimate();
      }
      return market.read(prefs.marketScope(), pinned);
    }
    if (input.op === "pin") {
      pinned = lastSuccess;
      publishLatest();
    } else if (input.op === "scope" && "scope" in input)
      prefs.setMarketScope(readScope(input.scope));
    else if (input.op === "save" && "entry" in input) {
      const entry = input.entry;
      if (
        entry &&
        typeof entry === "object" &&
        "kind" in entry &&
        entry.kind === "item" &&
        lastSuccess &&
        pinned?.id !== lastSuccess.id &&
        (!("confirmAgainst" in entry) ||
          entry.confirmAgainst !== lastSuccess.id)
      )
        throw Error("Latest scan changed. Check pinned item.");
      await market.save(prefs.marketScope(), pinned, entry);
    } else throw Error("Unknown request");
    if (input.op !== "pin") refreshEstimate();
    return market.read(prefs.marketScope(), pinned);
  });
  ipcMain.handle("preferences:read", () => prefs.read());
  ipcMain.handle("preferences:save", (event, input: unknown) => {
    if (
      !settings ||
      event.sender !== settings.webContents ||
      event.senderFrame !== settings.webContents.mainFrame
    )
      return false;
    const value = normalize(input);
    try {
      prefs.save(value);
    } catch {
      dialog.showErrorBox(
        "PoE2 Savant",
        "Could not save your preferences. Check local storage and try again.",
      );
      return false;
    }
    arrange();
    overlay.webContents.send("preferences:changed", value);
    return true;
  });
  ipcMain.on("error:copy", (event, text: unknown) => {
    if (
      typeof text !== "string" ||
      text.length > 512 ||
      event.senderFrame !== event.sender.mainFrame
    )
      return;
    if (
      ![overlay, settings].some(
        (win) => win && !win.isDestroyed() && win.webContents === event.sender,
      )
    )
      return;
    clipboard.writeText(text).catch(() => {
      // Diagnostic copies are silent, including when another app holds the clipboard.
    });
  });
  ipcMain.on("overlay:hide", hide);
  ipcMain.on("overlay:show", show);
  ipcMain.on("settings:open", openSettings);
  screen.on("display-metrics-changed", arrange);
  screen.on("display-removed", arrange);
  app.on("second-instance", show);

  const journal = tracker((rows) => storage.observe(rows));
  ipcMain.handle("inspection:distinct", (event, id: unknown) => {
    if (
      quitting ||
      overlay.isDestroyed() ||
      event.sender !== overlay.webContents ||
      event.senderFrame !== overlay.webContents.mainFrame
    )
      return false;
    return journal.confirm(id);
  });
  app.on("before-quit", journal.reset);
  const keys = shortcuts(
    overlay,
    (result) => {
      if (quitting || overlay.isDestroyed()) return;
      journal.reset();
      // Keep the current view intact until the next result or error is ready.
      latest = result.status === "Item" ? pinItem(result) : null;
      guidance = undefined;
      if (result.status !== "Item") refreshEstimate();
      if (result.status === "Reading") return;
      const resize = expanded !== (result.status === "Item");
      expanded = result.status === "Item";
      if (result.status === "Item") {
        lastSuccess = latest;
        publishLatest();
        const summary = analyse(result, book);
        const item = {
          ...result,
          summary,
          ...(summary.base || result.category === "Boots"
            ? { guidance: guide(result, summary) }
            : {}),
        };
        scanDetails =
          result.itemText +
          "\n\nSavant · " +
          catalogueRevision +
          "\n" +
          JSON.stringify({
            base: summary.base,
            slots: summary.open,
            mods: summary.lines.map((l, i) => [
              result.mods[i]?.text,
              l.group,
              l.conflict,
            ]),
            route: item.guidance?.outcome,
            reason: item.guidance?.reason,
            issue: item.guidance?.issue,
          });
        guidance = item.guidance;
        refreshEstimate();
        const rows = discoveries(result, summary, Date.now());
        if (rows.length) {
          const id = journal.start(rows, (notice) => {
            if (!quitting && !overlay.isDestroyed())
              overlay.webContents.send("inspection", { ...item, notice });
          });
          overlay.webContents.send("inspection", {
            ...item,
            notice: { id, state: "saving", stats: [], canConfirm: false },
          });
        } else overlay.webContents.send("inspection", item);
      } else overlay.webContents.send("inspection", result);
      if (!overlay.isVisible()) show();
      else if (resize) arrange();
    },
    toggle,
  );
  app.on("before-quit", keys.close);
  let conflict = false;
  ipcMain.handle("shortcut", (event, input: unknown) => {
    if (input !== undefined) {
      if (
        !settings ||
        event.sender !== settings.webContents ||
        event.senderFrame !== settings.webContents.mainFrame ||
        typeof input !== "string" ||
        !["", "E", "Q", "2"].includes(input)
      )
        throw new Error("Invalid shortcut");
      conflict = !keys.bind(input, () => prefs.setShortcut(input));
      if (!conflict) {
        journal.reset();
        expanded = false;
        arrange();
        overlay.webContents.send("shortcut:update", keys.active());
      }
    }
    return {
      letter: keys.active(),
      conflict,
      toggleAvailable: keys.toggleAvailable,
    };
  });
  conflict = !keys.bind(prefs.shortcut(), () => undefined);
  await overlay.loadFile(page);
  const tray = new Tray(icon);
  tray.setToolTip("PoE2 Savant");
  tray.setContextMenu(
    Menu.buildFromTemplate(
      trayMenu({ show, hide, settings: openSettings, quit: () => app.quit() }),
    ),
  );
  tray.on("click", toggle);
  app.on("will-quit", () => tray.destroy());
  show();
}
start().catch(() => {
  dialog.showErrorBox(
    "PoE2 Savant",
    "Could not open the desktop app. Check your local data folder and use a compatible Savant version.",
  );
  app.exit(1);
});
