import { BrowserWindow, ipcMain, screen, app } from "electron";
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
      const owner = win,
        frame = e.senderFrame;
      const live = () =>
        !!owner &&
        owner === win &&
        !owner.isDestroyed() &&
        owner.webContents === e.sender &&
        frame === e.sender.mainFrame &&
        frame.url === url;
      if (!live())
        return { ok: false, code: "invalid", message: "Unknown window." };
      const cmd = decodeRequest(value);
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
  function open() {
    if (alive()) {
      if (win!.isMinimized()) win!.restore();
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
    ipcMain.removeHandler("studio:request");
  });
  return { open, publish };
}
