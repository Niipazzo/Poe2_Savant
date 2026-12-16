import { contextBridge, ipcRenderer } from "electron";
import type { Preferences } from "./preferences";

const bridge = {
  read: (): Promise<Preferences> =>
    ipcRenderer.invoke("preferences:read") as Promise<Preferences>,
  save: (value: Preferences): Promise<boolean> =>
    ipcRenderer.invoke("preferences:save", value) as Promise<boolean>,
  hide: () => ipcRenderer.send("overlay:hide"),
  show: () => ipcRenderer.send("overlay:show"),
  settings: () => ipcRenderer.send("settings:open"),
  subscribe: (update: (prefs: Preferences) => void) => {
    const receive = (_: unknown, prefs: Preferences) => update(prefs);
    ipcRenderer.on("preferences:changed", receive);
    return () => {
      ipcRenderer.off("preferences:changed", receive);
    };
  },
};
contextBridge.exposeInMainWorld("savant", bridge);
export type Bridge = typeof bridge;
