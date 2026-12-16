import type { Rectangle, Size } from "electron";
import type { Preferences } from "./preferences";

type Actions = Record<"show" | "hide" | "settings" | "quit", () => void>;
export function trayMenu(actions: Actions) {
  return [
    { label: "Show overlay", click: actions.show },
    { label: "Hide overlay", click: actions.hide },
    { label: "Settings", click: actions.settings },
    { label: "Quit", click: actions.quit },
  ];
}

export function position(
  area: Rectangle,
  size: Size,
  corner: Preferences["corner"],
) {
  const place = (space: number, end: boolean) =>
    Math.max(0, end ? space - 24 : Math.min(24, space));
  return {
    x: area.x + place(area.width - size.width, corner.endsWith("right")),
    y: area.y + place(area.height - size.height, corner.startsWith("Bottom")),
  };
}

export function overlaySize(size: Preferences["size"]): Size {
  switch (size) {
    case "Small":
      return { width: 330, height: 188 };
    case "Medium":
      return { width: 368, height: 206 };
    case "Large":
      return { width: 416, height: 230 };
  }
}
