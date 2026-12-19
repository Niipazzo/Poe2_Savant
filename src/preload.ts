import { playCue, readCue, type Cue } from "./captureSound";
import type { CaptureCommand, CaptureView } from "./capture";
import type { BuilderView } from "./builderView";
declare const __SAVANT_BUILDER__: boolean;
import type { Assessment } from "./evaluation";
import type { Profiles } from "./financial";
import type { RequestMarket } from "./prices";
import type { MarketData } from "./market";
import { contextBridge, ipcRenderer } from "electron";
import type { Preferences } from "./preferences";

import type { Inspection } from "./parser";
import type { BenchState, Operation } from "./sessions";
ipcRenderer.on("capture:cue", (_, value: unknown) => {
  void playCue(readCue(value)).catch(() => {});
});
const bridge = {
  openStudio: () => ipcRenderer.send("studio:open"),
  release: ipcRenderer.sendSync(
    "release:read",
  ) as import("./release").Selection,
  captureSound: (input?: Cue) =>
    ipcRenderer.invoke("capture:sound", input) as Promise<Cue>,
  captures: (command?: CaptureCommand) =>
    ipcRenderer.invoke("captures", command) as Promise<CaptureView>,
  onCapture: (fn: () => void) => {
    const receive = () => fn();
    ipcRenderer.on("captures:update", receive);
    return () => {
      ipcRenderer.off("captures:update", receive);
    };
  },
  knowledge:
    typeof __SAVANT_BUILDER__ !== "undefined" && __SAVANT_BUILDER__
      ? (cmd?: "check" | "undo") =>
          ipcRenderer.invoke("knowledge", cmd) as Promise<BuilderView>
      : null,
  toggleDetails: () => ipcRenderer.send("overlay:expand"),
  onExpanded: (update: (open: boolean) => void) => {
    const receive = (_: unknown, open: boolean) => update(open);
    ipcRenderer.on("overlay:expanded", receive);
    return () => {
      ipcRenderer.off("overlay:expanded", receive);
    };
  },
  pins: (name?: string, group?: number) =>
    ipcRenderer.invoke("currency:pins", name, group) as Promise<
      [string, number][]
    >,
  openBench: (currency = false) => ipcRenderer.send("bench:show", currency),
  onOpenBench: (go: (currency: boolean) => void) => {
    const fn = (_: unknown, currency: boolean) => go(currency);
    ipcRenderer.on("bench:open", fn);
    return () => {
      ipcRenderer.off("bench:open", fn);
    };
  },
  onBench: (fn: (s: BenchState) => void) => {
    const receive = (_: unknown, s: BenchState) => fn(s);
    ipcRenderer.on("bench:state", receive);
    return () => {
      ipcRenderer.off("bench:state", receive);
    };
  },
  bench: () => ipcRenderer.invoke("bench") as Promise<BenchState>,
  inspectText: async (text: string) => {
    const reply = (await ipcRenderer.invoke("studio:request", {
      version: 1,
      op: "inspect",
      text,
    })) as import("../packages/framework").Reply;
    if (!reply.ok) throw Error(reply.message);
  },
  change: (s: BenchState, cmd: Operation) =>
    ipcRenderer.invoke("bench", {
      ...cmd,
      token: s.token,
      sessionId: s.session?.id ?? null,
      revision: s.session?.revision ?? 0,
    }) as Promise<void>,
  onLatest: (update: (scan: { id: string; name: string } | null) => void) => {
    const receive = (_: unknown, scan: Parameters<typeof update>[0]) =>
      update(scan);
    ipcRenderer.on("scan:latest", receive);
    return () => {
      ipcRenderer.off("scan:latest", receive);
    };
  },
  copyReport: (id: number): Promise<boolean> =>
    ipcRenderer.invoke("report:copy", id) as Promise<boolean>,
  onEstimate: (update: (value: Assessment | null) => void) => {
    const receive = (_: unknown, value: Parameters<typeof update>[0]) =>
      update(value);
    ipcRenderer.on("estimate", receive);
    return () => {
      ipcRenderer.off("estimate", receive);
    };
  },
  financial: (profiles?: Profiles): Promise<Profiles> =>
    ipcRenderer.invoke("financial", profiles) as Promise<Profiles>,
  market: (request: RequestMarket): Promise<MarketData> =>
    ipcRenderer.invoke("market", request) as Promise<MarketData>,
  distinct: (id: string): Promise<boolean> =>
    ipcRenderer.invoke("inspection:distinct", id) as Promise<boolean>,
  shortcut: (
    letter?: string,
  ): Promise<{ letter: string; conflict: boolean; toggleAvailable: boolean }> =>
    ipcRenderer.invoke("shortcut", letter) as Promise<{
      letter: string;
      conflict: boolean;
      toggleAvailable: boolean;
    }>,
  onShortcut: (fn: (letter: string) => void) => {
    const receive = (_: unknown, letter: string) => fn(letter);
    ipcRenderer.on("shortcut:update", receive);
    return () => {
      ipcRenderer.off("shortcut:update", receive);
    };
  },
  inspect: (fn: (result: Inspection) => void) => {
    const receive = (_: unknown, result: Inspection) => fn(result);
    ipcRenderer.on("inspection", receive);
    return () => {
      ipcRenderer.off("inspection", receive);
    };
  },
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
window.addEventListener("click", (event) => {
  if (!event.isTrusted || !(event.target instanceof Element)) return;
  const text = event.target
    .closest('[data-copy-error], [role="alert"]')
    ?.textContent?.trim();
  if (text) ipcRenderer.send("error:copy", text);
});
