import { expect, it } from "vitest";
import {
  release,
  resolveContext,
  accepts,
  type GameContext,
} from "../src/gameContext";
const scope = { patch: release.patch, league: release.league };
const resolve = (
  game: import("../src/gameContext").GameVersion | undefined,
  revision = "a",
  item = {},
) => resolveContext(game, scope, revision, item);
it("requires a verified build and a single matching knowledge revision", () => {
  expect(resolve(release).error).toBeNull();
  for (const ctx of [
    resolve(undefined),
    resolve({ ...release, build: "new" }),
    resolve(release, ""),
    resolve(release, "a", { patch: "0.5.5" }),
    resolve(release, "a", { league: "other" }),
    resolveContext(release, { ...scope, league: "" }, "a", {}),
  ])
    expect(ctx.error).toBeTruthy();
});
it("rejects stale worker and cache results even after switching back", () => {
  const a = resolve(release),
    b = resolve(release, "b");
  const request = { key: a.key, token: 1 };
  expect(accepts(request, request)).toBe(true);
  expect(accepts(request, { ...request, key: b.key })).toBe(false);
  expect(accepts(request, { ...request, token: 3 })).toBe(false);
});
it("keeps the active contract independent of provider payloads", () => {
  const ctx: GameContext = resolve(release);
  expect(Object.keys(ctx).sort()).toEqual([
    "build",
    "error",
    "key",
    "league",
    "patch",
    "revision",
    "version",
  ]);
});
