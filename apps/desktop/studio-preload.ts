import { contextBridge, ipcRenderer } from "electron";
import type { Client, ClientState, Reply } from "../../packages/framework";
let pending = false;
let navigate: (() => void) | undefined;
ipcRenderer.on("studio:market", () => {
  if (navigate) navigate();
  else pending = true;
});
const bridge: Client = {
  onMarket(fn) {
    navigate = fn;
    if (pending) {
      pending = false;
      fn();
    }
    return () => {
      navigate = undefined;
    };
  },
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
