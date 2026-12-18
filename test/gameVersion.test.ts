import { it, expect } from "vitest";
import { identify, libraryPaths } from "../src/gameVersion";
const manifest =
  '"appid" "2694490"\n"StateFlags" "4"\n"buildid" "27464856"\n"TargetBuildID" "27464856"';
it("reads installed PoE2 builds only, without guessing future patch compatibility", () => {
  expect(identify(manifest)).toEqual({
    version: "1.0.0c",
    patch: "1.0",
    build: "27464856",
  });
  for (const input of [
    "",
    manifest.replace("2694490", "123"),
    manifest.replace('"4"', '"6"'),
    manifest.replace("27464856", "99999999"),
    manifest.replace("buildid", "PreviousBuildID"),
  ])
    expect(identify(input)).toBeUndefined();
});
it("finds Steam libraries on secondary drives", () => {
  expect(
    libraryPaths('"path" "F:\\\\SteamLibrary"\n"path" "relative"'),
  ).toEqual(["F:\\SteamLibrary"]);
});
