import { inspector, waitForScanRelease } from "./inspection";
import { setTimeout as delay } from "node:timers/promises";
import { grab } from "./grab";
import koffi from "koffi";
import type { BrowserWindow } from "electron";
import type { Inspection } from "./parser";
import { parseScan } from "./scanPrice";

const user = koffi.load("user32.dll");
const kernel = koffi.load("kernel32.dll");
const foreground = user.func("uintptr_t GetForegroundWindow()");
const title = user.func("int GetWindowTextW(uintptr_t,void *,int)");
const processId = user.func(
  "uint32_t GetWindowThreadProcessId(uintptr_t, void *)",
);
const openProcess = kernel.func(
  "uintptr_t OpenProcess(uint32_t, int, uint32_t)",
);
const imageName = kernel.func(
  "int QueryFullProcessImageNameW(uintptr_t,uint32_t,void *,void *)",
);
const closeHandle = kernel.func("int CloseHandle(uintptr_t)");
const key = user.func("int16_t GetAsyncKeyState(int)");
const sequence = user.func("uint32_t GetClipboardSequenceNumber()");
const listen = user.func("int AddClipboardFormatListener(uintptr_t)");
const unlisten = user.func("int RemoveClipboardFormatListener(uintptr_t)");
const owner = user.func("uintptr_t GetClipboardOwner()");
const openClipboard = user.func("int OpenClipboard(uintptr_t)");
const getData = user.func("uintptr_t GetClipboardData(uint32_t)");
const closeClipboard = user.func("int CloseClipboard()");
const size = kernel.func("size_t GlobalSize(uintptr_t)");
const lock = kernel.func("void *GlobalLock(uintptr_t)");
const unlock = kernel.func("int GlobalUnlock(uintptr_t)");
const register = user.func(
  "int RegisterHotKey(uintptr_t,int,uint32_t,uint32_t)",
);
const sendInput = user.func("uint32_t SendInput(uint32_t,void *,int)");
const unregister = user.func("int UnregisterHotKey(uintptr_t,int)");

function pid(window: number) {
  const buf = Buffer.alloc(4);
  if (window) processId(window, buf);
  return buf.readUInt32LE();
}
export function game() {
  const window = Number(foreground());
  const name = Buffer.alloc(512);
  const count = Number(title(window, name, 256));
  if (!/^Path of Exile 2\b/i.test(name.toString("utf16le", 0, count * 2)))
    return 0;
  const id = pid(window);
  const handle = Number(openProcess(0x1000, 0, id)); // PROCESS_QUERY_LIMITED_INFORMATION
  if (!handle) return 0;
  try {
    const path = Buffer.alloc(4096),
      length = Buffer.alloc(4);
    length.writeUInt32LE(path.length / 2);
    if (!imageName(handle, 0, path, length)) return 0;
    return /\\PathOfExile(?:2)?(?:_x64)?(?:Steam|_EGS)?\.exe$/i.test(
      path.toString("utf16le", 0, length.readUInt32LE() * 2),
    )
      ? id
      : 0;
  } finally {
    closeHandle(handle);
  }
}
export function copyKeys(ctrlHeld: boolean) {
  const events = ctrlHeld
    ? [
        [67, 0],
        [67, 2],
      ]
    : [
        [17, 0],
        [67, 0],
        [67, 2],
        [17, 2],
      ];
  // Win64 INPUT is 40 bytes. KEYBDINPUT begins at offset 8.
  const bytes = Buffer.alloc(events.length * 40);
  events.forEach(([vk, flags], i) => {
    bytes.writeUInt32LE(1, i * 40);
    bytes.writeUInt16LE(vk!, i * 40 + 8);
    bytes.writeUInt32LE(flags!, i * 40 + 12);
  });
  return bytes;
}
export async function sendCopy(
  held: boolean,
  emit: (bytes: Buffer) => number,
  pause: () => Promise<void>,
) {
  const bytes = copyKeys(held);
  if (held) return emit(bytes) === 2;
  // Keep Ctrl pressed while the game processes C. Release our modifier even on failure.
  const sent = emit(bytes.subarray(0, 120));
  if (!sent) return false;
  let released = 0;
  try {
    if (sent === 3) await pause();
  } finally {
    released = emit(bytes.subarray(sent === 2 ? 80 : 120));
  }
  return sent === 3 && released === 1;
}
type ClipboardState = {
  foreground: number;
  generation: number;
  writer: number | null;
};

// A missing owner HWND is distinct from a nonzero HWND whose PID lookup failed.
export function readFreshItem(
  id: number,
  expected: number,
  state: ClipboardState,
  readText: () => string | null | { status: "NoText" },
  index?: import("./identities").Acquisition,
) {
  if (state.generation !== expected || state.foreground !== id)
    return { status: "Replaced" } as const;
  if (state.writer !== null && state.writer !== id)
    return { status: "Owner" } as const;
  const text = readText();
  if (state.writer === null && typeof text === "string") {
    const result = parseScan(text, index);
    if (result.status === "Unsupported" && text.startsWith("Item Class: "))
      return { status: "Unsupported" } as const;
    if (result.status !== "Item" && result.status !== "Trade")
      return { status: "Unverified" } as const;
  }
  return text;
}

function readText() {
  const data = Number(getData(13)); // CF_UNICODETEXT
  if (!data) return { status: "NoText" } as const;
  const length = Number(size(data));
  if (length < 2 || length > 65538) return null;
  const pointer: unknown = lock(data);
  if (!pointer) return null;
  try {
    return (
      koffi.decode.string16(pointer, Math.floor(length / 2)).split("\0")[0] ??
      null
    );
  } finally {
    unlock(data);
  }
}

function read(
  id: number,
  expected: number,
  index?: import("./identities").Acquisition,
) {
  if (!openClipboard(0)) return { status: "Busy" } as const;
  try {
    const window = Number(owner());
    return readFreshItem(
      id,
      expected,
      {
        foreground: game(),
        generation: Number(sequence()),
        writer: window === 0 ? null : pid(window),
      },
      readText,
      index,
    );
  } finally {
    closeClipboard();
  }
}
export function shortcuts(
  win: BrowserWindow,
  report: (result: Inspection | null) => void,
  acquisition: () => import("./identities").Acquisition,
  commands: {
    open: () => void;
    market: () => void;
    begin: () => void;
    scan: (result: Inspection | null) => void;
  },
) {
  const handle = Number(win.getNativeWindowHandle().readBigUInt64LE());
  let current = "";
  const copyMode = "Ctrl+C";
  const updateMessage = 0x031d;
  let generation = 0;
  const bound = new Set<number>();
  let scanning = false;
  let updates = 0;
  async function inspectHovered() {
    const id = game();
    if (scanning) return;
    if (!id) {
      commands.scan({ status: "Focus" });
      return;
    }
    const held = (vk: number) => Boolean(Number(key(vk)) & 0x8000);
    scanning = true;
    const version = ++generation;
    const currentScan = () =>
      !win.isDestroyed() && version === generation && game() === id;
    try {
      await inspector(
        {
          game: () => (currentScan() ? id : 0),
          release: () => waitForScanRelease(held, currentScan, () => delay(12)),
          sequence: () => Number(sequence()),
          watchChange() {
            const start = updates;
            const temporary = current !== copyMode;
            if (temporary) {
              if (!listen(handle)) return undefined;
              win.hookWindowMessage(updateMessage, nativeCopy);
            }
            return {
              changed: () => updates !== start,
              close() {
                if (temporary && current !== copyMode && !win.isDestroyed()) {
                  unlisten(handle);
                  win.unhookWindowMessage(updateMessage);
                }
              },
            };
          },
          copy() {
            if ([16, 17, 18, 50, 67, 91, 92].some(held) || !currentScan())
              return false;
            return sendCopy(
              false,
              (bytes) => Number(sendInput(bytes.length / 40, bytes, 40)),
              () => delay(25),
            );
          },
          wait: () => delay(25),
          read(pid, expected) {
            const input = read(pid, expected, acquisition());
            return Number(sequence()) === expected
              ? input
              : { status: "Replaced" };
          },
        },
        (result) => {
          if (win.isDestroyed() || version !== generation) return;
          if (game() !== id) return commands.scan({ status: "Focus" });
          if (result.status === "Reading") commands.begin();
          else commands.scan(result);
        },
        acquisition,
      )();
    } finally {
      scanning = false;
    }
  }
  function nativeCopy() {
    updates++;
    if (scanning) return;
    const held = (vk: number) => Boolean(Number(key(vk)) & 0x8000);
    if (
      current !== copyMode ||
      !held(17) ||
      !held(67) ||
      [16, 18, 91, 92].some(held)
    )
      return;
    const id = game();
    if (!id) return;
    const version = ++generation;
    const expected = Number(sequence());
    function attempt(retries: number) {
      if (version !== generation || current !== copyMode || game() !== id)
        return;
      const input = read(id, expected, acquisition());
      if (
        input &&
        typeof input !== "string" &&
        input.status === "Busy" &&
        retries > 0
      ) {
        setTimeout(() => attempt(retries - 1), 20);
        return;
      }
      if (typeof input !== "string" && input?.status === "Unsupported")
        report(null);
      if (typeof input === "string") {
        const result = parseScan(input, acquisition());
        report(result);
      }
    }
    attempt(8);
  }
  function remove(binding: string) {
    if (binding === copyMode) {
      generation++;
      unlisten(handle);
      win.unhookWindowMessage(updateMessage);
    } else if (binding) unregister(handle, binding.charCodeAt(0));
  }
  let listenMarket: ((get: () => ReturnType<typeof grab>) => void) | undefined;
  function capture(callback?: typeof listenMarket) {
    if (!callback && listenMarket) unregister(handle, 53);
    if (callback && !listenMarket && !register(handle, 53, 0x4001, 53))
      return false;
    listenMarket = callback;
    return true;
  }
  win.hookWindowMessage(0x312, (param) => {
    const page = param.readUInt32LE();
    if (bound.has(page)) {
      if (page === 49) commands.open();
      if (page === 50)
        setImmediate(() => {
          if (!win.isDestroyed())
            void inspectHovered().catch(() => commands.scan(null));
        });
      if (page === 51) commands.market();
      return;
    }
    if (page === 53 && listenMarket) {
      const hwnd = Number(foreground()),
        id = game();
      if (id)
        setImmediate(() => {
          if (
            !win.isDestroyed() &&
            game() === id &&
            Number(foreground()) === hwnd
          )
            listenMarket?.(() =>
              grab(hwnd, () => Number(foreground()) === hwnd && game() === id),
            );
        });
      return;
    }
  });
  const unavailable: string[] = [];
  for (const vk of [49, 50, 51]) {
    if (register(handle, vk, 0x4001, vk)) bound.add(vk);
    else unavailable.push("Alt+" + String.fromCharCode(vk));
  }
  function bind(next: string, save: () => void) {
    if (next === current) {
      try {
        save();
        return true;
      } catch {
        return false;
      }
    }

    // MOD_ALT and MOD_NOREPEAT
    if (next === copyMode) {
      if (!listen(handle)) return false;
      win.hookWindowMessage(updateMessage, nativeCopy);
    } else if (next) return false;
    try {
      save();
    } catch {
      remove(next);
      return false;
    }
    remove(current);
    current = next;
    return true;
  }
  return {
    bind,
    unavailable,
    capture,
    active: () => current,
    close: () => {
      generation++;
      for (const vk of bound) unregister(handle, vk);
      bound.clear();
      capture();
      remove(current);
      current = "";
    },
  };
}
