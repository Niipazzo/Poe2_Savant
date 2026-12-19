import { execFile } from "node:child_process";
import { readFile, access } from "node:fs/promises";
import { win32 } from "node:path";
import { promisify } from "node:util";

import { release, type GameVersion } from "./gameContext";
export type { GameVersion } from "./gameContext";
// Steam build -> client display version and independently supported reference family.
// https://maxdps.com/poe2/patch-notes/1-0-0c-hotfix-4
export function identify(manifest: string): GameVersion | undefined {
  if (
    !/"appid"\s+"2694490"/i.test(manifest) ||
    !/"StateFlags"\s+"4"/i.test(manifest)
  )
    return;
  const build = manifest.match(/"buildid"\s+"(\d+)"/i)?.[1];
  const target = manifest.match(/"TargetBuildID"\s+"(\d+)"/i)?.[1];
  if (target && target !== "0" && target !== build) return;
  if (build === release.build)
    return { build, version: release.version, patch: release.patch };
}
export function libraryPaths(vdf: string) {
  return [...vdf.matchAll(/"path"\s+"([a-z]:\\\\[^"]*)"/gi)].map((m) =>
    m[1]!.replaceAll("\\\\", "\\"),
  );
}
async function steamRoot() {
  try {
    const { stdout } = await promisify(execFile)(
      win32.join(
        process.env.SystemRoot ?? "C:\\Windows",
        "System32",
        "reg.exe",
      ),
      ["query", "HKCU\\Software\\Valve\\Steam", "/v", "SteamPath"],
      { windowsHide: true, timeout: 1500 },
    );
    const path = stdout.match(/SteamPath\s+REG_SZ\s+(.+)/i)?.[1]?.trim();
    if (path && /^[a-z]:[\\/]/i.test(path)) return win32.normalize(path);
  } catch {
    /* Steam may be absent. */
  }
  return win32.join(
    process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)",
    "Steam",
  );
}
export async function detectGame(library?: string) {
  if (process.platform !== "win32") return;
  const root = library ?? (await steamRoot());
  const vdf = await readFile(
    win32.join(root, "steamapps", "libraryfolders.vdf"),
    "utf8",
  ).catch(() => "");
  const manifests: string[] = [];
  for (const library of new Set([root, ...libraryPaths(vdf)])) {
    const apps = win32.join(library, "steamapps");
    try {
      const manifest = await readFile(
        win32.join(apps, "appmanifest_2694490.acf"),
        "utf8",
      );
      await access(
        win32.join(apps, "common", "Path of Exile 2", "PathOfExileSteam.exe"),
      );
      manifests.push(manifest);
    } catch {
      /* Ignore libraries without the game. */
    }
  }
  if (manifests.length === 1) return installedGame(manifests[0]!);
}

// Keep an unsupported installation distinct from an offline profile.
export function installedGame(manifest: string): GameVersion {
  return (
    identify(manifest) ?? {
      build: manifest.match(/"buildid"\s+"(\d+)"/i)?.[1] ?? "",
      version: "",
      patch: "",
    }
  );
}
