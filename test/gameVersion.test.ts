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
