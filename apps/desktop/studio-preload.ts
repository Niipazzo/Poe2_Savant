import { contextBridge, ipcRenderer } from "electron";
import type { Client, ClientState, Reply } from "../../packages/framework";
const bridge: Client = {
  request: async (input) =>
    (await ipcRenderer.invoke("studio:request", input)) as Reply,
  subscribe: (fn) => {
    const receive = (_: unknown, value: ClientState) => fn(value);
    ipcRenderer.on("studio:update", receive);
    return () => {
      ipcRenderer.off("studio:update", receive);
    };
  },
};
contextBridge.exposeInMainWorld("studio", bridge);
