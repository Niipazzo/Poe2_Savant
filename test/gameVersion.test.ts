import { release, resolveContext, workerScope } from "../src/gameContext";
import { compatibility } from "../src/release";
import { it, expect } from "vitest";
import { marketAvailable } from "../src/market";
import { installedGame, identify, libraryPaths } from "../src/gameVersion";
const manifest =
  '"appid" "2694490"\n"StateFlags" "4"\n"buildid" "27491293"\n"TargetBuildID" "27491293"';
it("reads installed PoE2 builds only, without guessing future patch compatibility", () => {
  expect(identify(manifest)).toEqual({
    version: "1.0.0c",
    patch: "1.0",
    build: "27491293",
  });
  for (const input of [
    "",
    manifest.replace("2694490", "123"),
    manifest.replace('"4"', '"6"'),
    manifest.replace("27491293", "99999999"),
    manifest.replaceAll("27491293", "27464856"),
    manifest.replace('TargetBuildID" "27491293', 'TargetBuildID" "27491294'),
    manifest.replace("buildid", "PreviousBuildID"),
  ])
    expect(identify(input)).toBeUndefined();
});
const update = new Date(2026, 11, 24, 12, 25, 54).getTime();
const newerManifest =
  manifest.replaceAll("27491293", "27643583") +
  '\n"LastUpdated" "' +
  update / 1000 +
  '"';
const startup =
  "2026/12/24 12:25:59 327203 a1e49116 [INFO Client 17888] [HTTP2] User agent: PoE poe2_production/tags/1.0.0c Windows x64";
it("accepts a later stable build only with current production startup evidence", () => {
  const game = identify(newerManifest, startup, update + 6000)!;
  expect(compatibility(game)).toBe("hotfix");
  expect(marketAvailable(game)).toBe(true);
  const ctx = resolveContext(game, release, "rev", {});
  expect(ctx.error).toBeNull();
  expect(ctx.build).toBe("27643583");
  expect(ctx.key).not.toBe(resolveContext(release, release, "rev", {}).key);
  expect(
    resolveContext(game, { ...release, league: "other" }, "rev", {}).error,
  ).toBeTruthy();
  const id = { key: ctx.key, token: 1 },
    view = { revision: "rev", input: release };
  expect(workerScope(id, view, game)).toBe(true);
  expect(workerScope(id, view, release)).toBe(false);
  expect(compatibility({ ...release, build: game.build })).toBe("unknown");
});
it("separates changed client versions from compatible hotfixes", () => {
  const game = identify(
    newerManifest,
    startup.replace("1.0.0c", "1.0.1"),
    update + 6000,
  )!;
  expect(compatibility(game)).toBe("family");
  const scope = { ...release, patch: game.patch };
  const ctx = resolveContext(game, scope, "rev", {});
  expect(ctx.error).toBeNull();
  expect(
    workerScope(
      { key: ctx.key, token: 1 },
      { revision: "rev", input: release },
      game,
    ),
  ).toBe(true);
  expect(
    resolveContext(game, scope, "rev", { patch: release.patch }).error,
  ).toBeTruthy();
  for (const version of ["1.0.0a", "1.0.01", "1.0.2-dev", "1.0.2.3"])
    expect(compatibility({ ...game, version, patch: version })).toBe("unknown");
  expect(game.patch).toBe("1.0.1");
  expect(resolveContext(game, release, "rev", {}).error).toContain("1.0.1");
  expect(
    compatibility(
      identify(
        newerManifest,
        startup.replace("1.0.0c", "1.1.0"),
        update + 6000,
      ),
    ),
  ).toBe("unknown");
});
it("rejects stale, future, malformed, incomplete or unrelated version signals", () => {
  for (const line of [
    undefined,
    startup.replace("12:25:59", "12:25:54"),
    startup.replace("12:25:59", "12:26:59"),
    startup.replace("production", "test"),
    "chat " + startup,
    startup.replace("12:25:59", "25:25:59"),
  ])
    expect(identify(newerManifest, line, update + 6000)).toBeUndefined();
  for (const input of [
    newerManifest.replace('"4"', '"6"'),
    newerManifest.replace("27643583", "27643584"),
    newerManifest.replaceAll("27643583", "27000000"),
    newerManifest.replace("LastUpdated", "Other"),
    newerManifest + '\\n"buildid" "1"',
  ])
    expect(identify(input, startup, update + 6000)).toBeUndefined();
});
it("finds Steam libraries on secondary drives", () => {
  expect(
    libraryPaths('"path" "F:\\\\SteamLibrary"\n"path" "relative"'),
  ).toEqual(["F:\\SteamLibrary"]);
});

it("separates an unknown Steam build from offline market browsing", () => {
  const newer = installedGame(manifest.replaceAll("27491293", "27491294"));
  expect(newer.build).toBe("27491294");
  expect(marketAvailable(newer)).toBe(false);
  expect(marketAvailable(installedGame(manifest))).toBe(true);
});
