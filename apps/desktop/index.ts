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
  editor: () => BrowserWindow | undefined | null,
  dispatch: (req: Request, live: () => boolean) => Promise<Reply>,
) {
  const page = join(dir, "studio.html"),
    url = pathToFileURL(page).href;
  let win: BrowserWindow | undefined;
  function alive() {
    return !!win && !win.isDestroyed();
  }
  function publish() {
    if (alive() && win!.webContents.getURL() === url)
      win!.webContents.send("studio:update", read());
  }
  ipcMain.handle(
    "studio:request",
    async (e, value: unknown): Promise<Reply> => {
      const cmd = decodeRequest(value);
      const secondary = editor();
      const inline =
        !!secondary &&
        !secondary.isDestroyed() &&
        secondary.webContents === e.sender &&
        cmd?.op === "inspect";
      const owner = inline ? secondary : win,
        frame = e.senderFrame;
      const live = () =>
        !!owner &&
        owner === (inline ? editor() : win) &&
        !owner.isDestroyed() &&
        owner.webContents === e.sender &&
        frame === e.sender.mainFrame &&
        (inline
          ? frame.url.split("#")[0] ===
            pathToFileURL(join(dir, "index.html")).href
          : frame.url === url);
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
  app.once("will-quit", () => {
    screen.off("display-removed", recover);
    screen.off("display-metrics-changed", recover);
    ipcMain.removeHandler("studio:request");
  });
  return { open, publish };
}
