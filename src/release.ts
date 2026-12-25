export type Release = Readonly<{
  build: string;
  version: string;
  patch: string;
  league: string;
}>;
export const bundled: Release = Object.freeze({
  build: "27491293",
  version: "1.0.0c",
  patch: "1.0",
  league: "Conquerors of Wraeclast",
});
export const capabilities = [
  "inspection",
  "market",
  "crafting",
  "builds",
] as const;
export type Selection = Readonly<{
  game: Release;
  id: string;
  sequence: number;
  blocked: boolean;
  knowledge: string;
  format?: "catalogue-v1";
  provenance?: { source: string; checked: string; reuse: string };
  capabilities: readonly string[];
}>;
export const baseline: Selection = Object.freeze({
  game: bundled,
  id: "bundled",
  sequence: 0,
  blocked: false,
  knowledge: "3a66998cdd053323faead359a8c637b6897a5c15b11b24acd42ef282e73f1a31",
  capabilities: Object.freeze(capabilities),
});

// Worker names carry only the main process's verified projection.
const prefix = "savant-release:";
function inherited(): (Selection & { installed?: Installed }) | undefined {
  if (typeof self !== "undefined" && self.name?.startsWith(prefix))
    return JSON.parse(self.name.slice(prefix.length)) as Selection;
}
const parent = inherited();
export const workerInstallation = parent?.installed;
export let selection: Selection = parent ?? baseline;
export let release = selection.game;
let started = false;
export function installRelease(approved: Selection) {
  if (started) throw Error("Release changes require restart");
  started = true;
  selection = approved;
  release = approved.game;
}
type Installed = Pick<Release, "build" | "version" | "patch"> & {
  source?: "client";
};
export function compatibility(game: Installed | undefined) {
  if (!game) return "unknown";
  const exact = game.build === release.build;
  const newer =
    game.source === "client" &&
    /^[1-9]\d{0,15}$/.test(game.build) &&
    BigInt(game.build) > BigInt(release.build);
  if (!exact && !newer) return "unknown";
  if (game.patch === release.patch && game.version === release.version)
    return exact ? "exact" : "hotfix";
  // Only the bundled, family-scoped reference permits forward production tags.
  // Never project prices or history into the reference patch.
  const tag = /^(\d+\.\d+)\.(0|[1-9]\d{0,8})([a-z]*)$/;
  const base = tag.exec(release.version),
    client = tag.exec(game.version);
  if (
    newer &&
    !selection.sequence &&
    !selection.blocked &&
    base &&
    client &&
    base[1] === release.patch &&
    client[1] === release.patch &&
    (Number(client[2]) > Number(base[2]) ||
      (client[2] === base[2] && client[3]! > base[3]!)) &&
    game.patch === game.version
  )
    return "family";
  return "unknown";
}
export function matchesBuild(game: Installed | undefined) {
  const result = compatibility(game);
  return result === "exact" || result === "hotfix" || result === "family";
}
// An unconfirmed custom release must not advance the profile's sequence.
export function blockRelease() {
  selection = Object.freeze({ ...selection, blocked: true });
}
export function requireBuild(
  game: Pick<Release, "build" | "version" | "patch"> | undefined,
) {
  if (selection.sequence && !matchesBuild(game)) blockRelease();
}
export function workerName(installed: Installed = release) {
  return prefix + JSON.stringify({ ...selection, installed });
}
