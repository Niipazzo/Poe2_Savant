import { it, expect, vi } from "vitest";
import { shortcuts } from "../src/windows";
import type { BrowserWindow } from "electron";
import type { Acquisition } from "../src/identities";
const win32 = vi.hoisted(() => ({
  keys: new Set([18, 50]),
  generation: 1,
  focus: true,
  send: vi.fn(),
  text: "Item Class: Stackable Currency\nRarity: Currency\nDivine Orb\n--------\nStack Size: 1/10",
}));
vi.mock("node:timers/promises", () => ({
  setTimeout: (ms: number) =>
    new Promise<void>((resolve) => setTimeout(resolve, ms)),
}));
vi.mock("../src/grab", () => ({}));
vi.mock("koffi", () => ({
  default: {
    decode: { string16: () => win32.text },
    load: () => ({
      func: (signature: string) => {
        const name = signature.split("(")[0]!.split(" ")[1]!;
        const api: Record<string, unknown> = {
          GetForegroundWindow: () => (win32.focus ? 1 : 0),
          GetWindowTextW: (_: number, b: Buffer) =>
            b.write("Path of Exile 2", "utf16le") / 2,
          GetWindowThreadProcessId: (_: number, b: Buffer) =>
            b.writeUInt32LE(42),
          QueryFullProcessImageNameW: (
            _: number,
            _f: number,
            b: Buffer,
            n: Buffer,
          ) =>
            n.writeUInt32LE(
              b.write("C:\\Game\\PathOfExile2.exe", "utf16le") / 2,
            ),
          GetAsyncKeyState: (vk: number) => (win32.keys.has(vk) ? -32768 : 0),
          GetClipboardSequenceNumber: () => win32.generation,
          GlobalSize: () => 512,
          SendInput: (count: number) => {
            win32.send(count);
            if (count === 3) win32.generation++;
            return count;
          },
        };
        return api[name] ?? (() => 1);
      },
    }),
  },
}));
it("dispatches a fresh currency scan exactly once after both shortcut keys lift", async () => {
  vi.useFakeTimers();
  const scan = vi.fn();
  const hooks = new Map<number, (p: Buffer) => void>();
  const win = {
    getNativeWindowHandle: () => Buffer.alloc(8),
    isDestroyed: () => false,
    hookWindowMessage: (id: number, callback: (p: Buffer) => void) =>
      hooks.set(id, callback),
  };
  const binding = shortcuts(
    win as unknown as BrowserWindow,
    vi.fn(),
    () => ({ classes: new Map() }) as Acquisition,
    { scan, begin: vi.fn(), open: vi.fn(), market: vi.fn() },
  );
  try {
    const press = () => hooks.get(0x312)!(Buffer.from([50, 0, 0, 0]));
    win32.focus = false;
    press();
    await vi.advanceTimersByTimeAsync(1);
    expect(scan).toHaveBeenCalledWith({ status: "Focus" });
    scan.mockClear();
    win32.focus = true;
    press();
    press();
    await vi.advanceTimersByTimeAsync(60);
    win32.keys.delete(18);
    await vi.advanceTimersByTimeAsync(30);
    expect(win32.send).not.toHaveBeenCalled();
    win32.keys.clear();
    await vi.advanceTimersByTimeAsync(150);
    expect(win32.send.mock.calls).toEqual([[3], [1]]);
    expect(scan).toHaveBeenCalledOnce();
    expect(scan).toHaveBeenCalledWith(
      expect.objectContaining({ status: "Trade", name: "Divine Orb" }),
    );
    win32.keys.add(18);
    press();
    await vi.advanceTimersByTimeAsync(20);
    win32.focus = false;
    await vi.advanceTimersByTimeAsync(40);
    expect(scan).toHaveBeenLastCalledWith({ status: "Focus" });
    expect(win32.send.mock.calls).toEqual([[3], [1]]);
  } finally {
    win32.focus = true;
    binding.close();
    vi.useRealTimers();
  }
});
