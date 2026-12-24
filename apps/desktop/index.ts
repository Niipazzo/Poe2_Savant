import { BrowserWindow, ipcMain, screen, app } from "electron";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  decodeRequest,
  type Request,
  type ClientState,
  type Reply,
} from "../../packages/framework";

export function studioHost(
  dir: string,
  icon: string,
  read: () => ClientState,
  dispatch: (req: Request, live: () => boolean) => Promise<Reply>,
) {
  const page = join(dir, "studio.html"),
    url = pathToFileURL(page).href;
  let compact: BrowserWindow | undefined;
  let flash = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  function reset() {
    clearTimeout(timer);
    flash = "";
    if (compact && !compact.isDestroyed()) {
      compact.setOpacity(1);
      compact.setIgnoreMouseEvents(false);
    }
  }
  function notify(text: string) {
    const box = overlay();
    reset();
    flash = text;
    position();
    box.setIgnoreMouseEvents(true);
    publish();
    box.setAlwaysOnTop(true, "screen-saver");
    box.showInactive();
    box.moveTop();
    function fade(step: number) {
      if (box.isDestroyed()) return;
      if (step === 0) {
        box.hide();
        reset();
        return;
      }
      box.setOpacity(step / 10);
      timer = setTimeout(() => fade(step - 1), 24);
    }
    timer = setTimeout(() => fade(9), 2000);
  }
  function compactState() {
    return flash ? { ...read(), flash } : read();
  }
  function position() {
    if (!compact || compact.isDestroyed()) return;
    const { corner, size } = read().settings,
      a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
    const width = Math.min(
        a.width,
        { Small: 330, Medium: 400, Large: 500 }[size],
      ),
      height = flash
        ? 60
        : Math.min(a.height, { Small: 230, Medium: 340, Large: 450 }[size]);
    compact.setBounds({
      width,
      height,
      x: a.x + (corner.endsWith("right") ? a.width - width : 0),
      y: a.y + (corner.startsWith("Bottom") ? a.height - height : 0),
    });
  }
  function overlay() {
    if (compact && !compact.isDestroyed()) return compact;
    const box = new BrowserWindow({
      show: false,
      skipTaskbar: true,
      focusable: false,
      frame: false,
      alwaysOnTop: true,
      backgroundColor: "#101416",
      webPreferences: {
        preload: join(dir, "studio-preload.cjs"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    compact = box;
    box.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    box.webContents.on("will-navigate", (e) => e.preventDefault());
    box.on("close", (e) => {
      e.preventDefault();
      box.hide();
    });
    void box.loadFile(page, { hash: "compact" }).catch(() => box.hide());
    return box;
  }
  function preview() {
    reset();
    const box = overlay();
    position();
    box.showInactive();
    publish();
  }
  screen.on("display-removed", position);
  screen.on("display-metrics-changed", position);
  let win: BrowserWindow | undefined;
  function alive() {
    return !!win && !win.isDestroyed();
  }
  function publish() {
    if (
      compact &&
      !compact.isDestroyed() &&
      compact.webContents.getURL() === url + "#compact"
    )
      compact.webContents.send("studio:update", compactState());
    if (alive() && win!.webContents.getURL() === url)
      win!.webContents.send("studio:update", read());
  }
  ipcMain.handle(
    "studio:request",
    async (e, value: unknown): Promise<Reply> => {
      const cmd = decodeRequest(value);
      const owner = win,
        frame = e.senderFrame;
      const live = () =>
        !!owner &&
        owner === win &&
        !owner.isDestroyed() &&
        owner.webContents === e.sender &&
        frame === e.sender.mainFrame &&
        frame.url === url;
      if (
        cmd?.op === "read" &&
        compact &&
        !compact.isDestroyed() &&
        e.sender === compact.webContents &&
        frame === e.sender.mainFrame &&
        frame.url === url + "#compact"
      )
        return { ok: true, state: compactState() };
      if (!live())
        return { ok: false, code: "invalid", message: "Unknown window." };

      if (!cmd)
        return {
          ok: false,
          code: "invalid",
          message: "Unsupported command or protocol version.",
        };
      try {
        const reply = await dispatch(cmd, live);
        return live()
          ? reply
          : { ok: false, code: "stale", message: "Window closed." };
      } catch {
        return {
          ok: false,
          code: "unavailable",
          message:
            "Could not complete the request. Check the active profile and retry.",
        };
      }
    },
  );
  function recover() {
    if (!alive()) return;
    const b = win!.getBounds(),
      a = screen.getDisplayMatching(b).workArea;
    const width = Math.min(b.width, a.width),
      height = Math.min(b.height, a.height);
    win!.setMinimumSize(Math.min(680, a.width), Math.min(520, a.height));
    win!.setBounds({
      width,
      height,
      x: Math.max(a.x, Math.min(b.x, a.x + a.width - width)),
      y: Math.max(a.y, Math.min(b.y, a.y + a.height - height)),
    });
  }
  screen.on("display-removed", recover);
  screen.on("display-metrics-changed", recover);
  function open() {
    if (alive()) {
      if (win!.isMinimized()) win!.restore();
      recover();
      win!.show();
      win!.focus();
      return;
    }
    const { width, height } = screen.getPrimaryDisplay().workAreaSize;
    const window = new BrowserWindow({
      width: Math.min(width, 1150),
      height: Math.min(height, 780),
      minWidth: Math.min(width, 680),
      minHeight: Math.min(height, 520),
      icon,
      show: false,
      backgroundColor: "#101616",
      autoHideMenuBar: true,
      webPreferences: {
        preload: join(dir, "studio-preload.cjs"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    win = window;
    const placement = join(app.getPath("userData"), "workspace-bounds.json");
    try {
      const b = JSON.parse(
        readFileSync(placement, "utf8"),
      ) as Electron.Rectangle;
      if (
        [b.x, b.y, b.width, b.height].every(
          (n) => Number.isSafeInteger(n) && Math.abs(n) < 100000,
        ) &&
        b.width >= 400 &&
        b.height >= 300
      ) {
        window.setBounds({ x: b.x, y: b.y, width: b.width, height: b.height });
        recover();
      }
    } catch {
      /* First use or unreadable geometry keeps the primary display default. */
    }
    window.once("close", () => {
      try {
        writeFileSync(placement, JSON.stringify(window.getNormalBounds()));
      } catch {
        /* Geometry is optional. */
      }
    });

    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    window.webContents.on("will-navigate", (e) => e.preventDefault());
    window.webContents.on("will-attach-webview", (e) => e.preventDefault());
    window.once("closed", () => {
      if (win === window) win = undefined;
    });
    window.once("ready-to-show", () => {
      if (!window.isDestroyed()) window.show();
    });
    void window.loadFile(page).catch(() => {
      if (!window.isDestroyed()) window.destroy();
    });
  }
  function market() {
    open();
    const wc = win!.webContents;
    const send = () => {
      if (!wc.isDestroyed() && wc.getURL() === url) wc.send("studio:market");
    };
    if (wc.isLoadingMainFrame() || wc.getURL() !== url)
      wc.once("did-finish-load", send);
    else send();
  }
  function dispose() {
    clearTimeout(timer);
    if (compact && !compact.isDestroyed()) compact.destroy();
  }
  app.once("will-quit", () => {
    screen.off("display-removed", position);
    screen.off("display-metrics-changed", position);
    screen.off("display-removed", recover);
    screen.off("display-metrics-changed", recover);
    ipcMain.removeHandler("studio:request");
  });
  return { open, market, notify, publish, overlay, preview, dispose };
}
