import { execFile } from "node:child_process";
import { readFile, access, open } from "node:fs/promises";
import { win32 } from "node:path";
import { promisify } from "node:util";

import { release, type GameVersion } from "./gameContext";
export type { GameVersion } from "./gameContext";
// Read only the client-generated production startup marker. Never persist log lines.
const marker =
  /^\d{4}\/\d\d\/\d\d \d\d:\d\d:\d\d \d+ [a-f0-9]+ \[INFO Client \d+\] \[HTTP2\] User agent: PoE poe2_production\/tags\/([0-9]+\.[0-9]+\.[0-9]+[a-z]*) Windows x64\r?$/;
function stableBuild(manifest: string) {
  function field(key: string) {
    const rows = [
      ...manifest.matchAll(new RegExp('"' + key + '"\\s+"([^"]*)"', "gi")),
    ];
    return rows.length === 1 ? rows[0]![1] : undefined;
  }
  const build = field("buildid"),
    target = field("TargetBuildID");
  if (
    field("appid") !== "2694490" ||
    field("StateFlags") !== "4" ||
    !build ||
    !/^[1-9]\d{0,15}$/.test(build) ||
    (/"TargetBuildID"/i.test(manifest) && target !== "0" && target !== build)
  )
    return;
  return build;
}
export function identify(
  manifest: string,
  startup?: string,
  now = Date.now(),
): GameVersion | undefined {
  const build = stableBuild(manifest);
  if (!build) return;
  if (build === release.build)
    return { build, version: release.version, patch: release.patch };
  const version = startup && marker.exec(startup)?.[1];
  const updates = [...manifest.matchAll(/"LastUpdated"\s+"([1-9]\d{8,10})"/gi)];
  if (
    !version ||
    !startup ||
    updates.length !== 1 ||
    BigInt(build) <= BigInt(release.build)
  )
    return;
  const [year, month, day, h, m, s] = startup
    .slice(0, 19)
    .split(/[\/ :]/)
    .map(Number) as [number, number, number, number, number, number];
  const launch = new Date(year, month - 1, day, h, m, s);
  if (
    launch.getTime() <= Number(updates[0]![1]) * 1000 ||
    launch.getTime() > now ||
    launch.getFullYear() !== year ||
    launch.getMonth() !== month - 1 ||
    launch.getDate() !== day ||
    launch.getHours() !== h ||
    launch.getMinutes() !== m ||
    launch.getSeconds() !== s
  )
    return;
  return {
    build,
    version,
    patch: version === release.version ? release.patch : version,
    source: "client",
  };
}

// Search backward in bounded overlapping blocks. Never use an older tag if
// a more recent startup reports an unsupported channel or version format.
async function latestStartup(path: string) {
  const file = await open(path, "r");
  try {
    const { size } = await file.stat();
    const block = 256 * 1024;
    for (
      let end = size;
      end > 0 && size - end < 16 * 1024 * 1024;
      end -= block
    ) {
      const offset = Math.max(0, end - block - 512);
      const { buffer, bytesRead } = await file.read(
        Buffer.alloc(end - offset),
        0,
        end - offset,
        offset,
      );
      const lines = buffer.toString("utf8", 0, bytesRead).split("\n");
      for (let i = lines.length - 2; i >= (offset ? 1 : 0); i--) {
        const line = lines[i]!;
        if (
          /^\d{4}\/\d\d\/\d\d \d\d:\d\d:\d\d \d+ [a-f0-9]+ \[INFO Client \d+\] \[HTTP2\] User agent: PoE /.test(
            line,
          )
        )
          return line;
      }
    }
  } finally {
    await file.close();
  }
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
  const manifests: { manifest: string; apps: string }[] = [];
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
      manifests.push({ manifest, apps });
    } catch {
      /* Ignore libraries without the game. */
    }
  }
  if (manifests.length !== 1) return;
  const { manifest, apps } = manifests[0]!;
  if (identify(manifest) || !stableBuild(manifest))
    return installedGame(manifest);
  const startup = await latestStartup(
    win32.join(apps, "common", "Path of Exile 2", "logs", "Client.txt"),
  ).catch(() => undefined);
  const current = await readFile(
    win32.join(apps, "appmanifest_2694490.acf"),
    "utf8",
  ).catch(() => "");
  return installedGame(current, current === manifest ? startup : undefined);
}

// Keep an unsupported installation distinct from an offline profile.
export function installedGame(manifest: string, startup?: string): GameVersion {
  return (
    identify(manifest, startup) ?? {
      build: manifest.match(/"buildid"\s+"(\d+)"/i)?.[1] ?? "",
      version: "",
      patch: "",
    }
  );
}
