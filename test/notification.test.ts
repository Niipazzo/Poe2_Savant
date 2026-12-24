import { vi, it, expect } from "vitest";
import { studioHost } from "../apps/desktop";
import type { ClientState } from "../packages/framework";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const box = vi.hoisted(() => ({
  hide: vi.fn(),
  showInactive: vi.fn(),
  setAlwaysOnTop: vi.fn(),
  moveTop: vi.fn(),
  setIgnoreMouseEvents: vi.fn(),
  setOpacity: vi.fn(),
  isDestroyed: () => false,
  setBounds: vi.fn(),
  on: vi.fn(),
  loadFile: () => Promise.resolve(),
  webContents: {
    setWindowOpenHandler: vi.fn(),
    on: vi.fn(),
    send: vi.fn(),
    getURL: () => pathToFileURL(resolve("studio.html")).href + "#compact",
  },
}));
vi.mock("electron", () => ({
  BrowserWindow: class {
    constructor() {
      return box;
    }
  },
  screen: {
    on: vi.fn(),
    getCursorScreenPoint: vi.fn(),
    getDisplayNearestPoint: () => ({
      workArea: { x: 0, y: 0, width: 900, height: 600 },
    }),
  },
  ipcMain: { handle: vi.fn() },
  app: { once: vi.fn() },
}));
it("shows only the latest scan without activation, then fades and resets", () => {
  vi.useFakeTimers();
  try {
    const host = studioHost(
      resolve("."),
      "",
      () =>
        ({ settings: { size: "Medium", corner: "Top right" } }) as ClientState,
      () => Promise.reject(Error()),
    );
    host.notify("Old");
    vi.advanceTimersByTime(1500);
    host.notify("New");
    expect(box.showInactive).toHaveBeenCalledTimes(2);
    expect(box.moveTop).toHaveBeenCalledTimes(2);
    expect(box.setIgnoreMouseEvents).toHaveBeenLastCalledWith(true);
    expect(box.webContents.send).toHaveBeenLastCalledWith(
      "studio:update",
      expect.objectContaining({ flash: "New" }),
    );
    vi.advanceTimersByTime(1999);
    expect(box.hide).not.toHaveBeenCalled();
    expect(box.setOpacity).toHaveBeenLastCalledWith(1);
    vi.advanceTimersByTime(1);
    expect(box.setOpacity).toHaveBeenLastCalledWith(0.9);
    vi.advanceTimersByTime(250);
    expect(box.hide).toHaveBeenCalledOnce();
    expect(box.setOpacity).toHaveBeenLastCalledWith(1);
    expect(box.setIgnoreMouseEvents).toHaveBeenLastCalledWith(false);
  } finally {
    vi.useRealTimers();
  }
});
