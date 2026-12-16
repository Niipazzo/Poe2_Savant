import { describe, it, expect, vi } from "vitest";
import { trayMenu, position } from "../src/desktop";
describe("desktop", () => {
  it("routes tray commands independently", () => {
    const actions = {
      show: vi.fn(),
      hide: vi.fn(),
      settings: vi.fn(),
      quit: vi.fn(),
    };
    const menu = trayMenu(actions);
    expect(menu.map((i) => i.label)).toEqual([
      "Show overlay",
      "Hide overlay",
      "Settings",
      "Quit",
    ]);
    menu.forEach((item, index) => {
      item.click();
      expect(Object.values(actions).map((fn) => fn.mock.calls.length)).toEqual(
        [0, 1, 2, 3].map((i) => Number(i <= index)),
      );
    });
  });
  it.each([
    ["Top left", -976, 34],
    ["Bottom left", -976, 386],
    ["Top right", -424, 34],
    ["Bottom right", -424, 386],
  ] as const)("anchors %s inside work area", (corner, x, y) => {
    expect(
      position(
        { x: -1000, y: 10, width: 1000, height: 600 },
        { width: 400, height: 200 },
        corner,
      ),
    ).toEqual({ x, y });
  });
});
