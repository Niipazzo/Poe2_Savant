import koffi from "koffi";
import type { Frame } from "./ocr";
const user = koffi.load("user32.dll"),
  gdi = koffi.load("gdi32.dll");
const rect = user.func("int GetClientRect(uintptr_t,void *)");
const acquire = user.func("uintptr_t GetDC(uintptr_t)");
const release = user.func("int ReleaseDC(uintptr_t,uintptr_t)");
const create = gdi.func("uintptr_t CreateCompatibleDC(uintptr_t)");
const destroy = gdi.func("int DeleteDC(uintptr_t)");
const bitmap = gdi.func("uintptr_t CreateCompatibleBitmap(uintptr_t,int,int)");
const select = gdi.func("uintptr_t SelectObject(uintptr_t,uintptr_t)");
const dispose = gdi.func("int DeleteObject(uintptr_t)");
const exclude = gdi.func("int ExcludeClipRect(uintptr_t,int,int,int,int)");
const blit = gdi.func(
  "int BitBlt(uintptr_t,int,int,int,int,uintptr_t,int,int,uint32_t)",
);
const pixels = gdi.func(
  "int GetDIBits(uintptr_t,uintptr_t,uint32_t,uint32_t,void *,void *,uint32_t)",
);
// One window DC read. Exclude the bottom-left HUD before OCR.
export function grab(hwnd: number, focused: () => boolean): Frame {
  const bounds = Buffer.alloc(16);
  if (!rect(hwnd, bounds)) throw Error("Window unavailable");
  const width = bounds.readInt32LE(8),
    height = bounds.readInt32LE(12);
  if (
    height < 1080 ||
    height > 2160 ||
    Math.abs(width / height - 16 / 9) > 0.01
  )
    throw Error("Use a 16:9 market layout at 1080p through 2160p");
  const dc = Number(acquire(hwnd));
  if (!dc) throw Error("Game unavailable");
  let target = 0,
    image = 0;
  try {
    target = Number(create(dc));
    image = Number(bitmap(dc, width, height));
    if (!target || !image) throw Error("Capture unavailable");
    const old = Number(select(target, image));
    if (!old) throw Error("Capture unavailable");
    try {
      if (
        !exclude(
          target,
          0,
          Math.floor(height * 0.79),
          Math.ceil(width * 0.35),
          height,
        ) ||
        !focused() ||
        !blit(target, 0, 0, width, height, dc, 0, 0, 0x00cc0020) ||
        !focused()
      )
        throw Error("Keep PoE2 in focus");
    } finally {
      select(target, old);
    }
    const info = Buffer.alloc(40);
    info.writeUInt32LE(40);
    info.writeInt32LE(width, 4);
    info.writeInt32LE(-height, 8);
    info.writeUInt16LE(1, 12);
    info.writeUInt16LE(32, 14);
    const data = Buffer.alloc(width * height * 4);
    if (pixels(target, image, 0, height, data, info, 0) !== height)
      throw Error("Capture unavailable");
    for (let j = Math.floor(height * 0.79); j < height; j++)
      data.fill(0, j * width * 4, (j * width + Math.ceil(width * 0.35)) * 4);
    return { width, height, data };
  } finally {
    if (image) dispose(image);
    if (target) destroy(target);
    release(hwnd, dc);
  }
}
