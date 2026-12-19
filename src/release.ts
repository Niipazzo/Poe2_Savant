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
  knowledge: "9260fa2c1399ca0f93a692deeacaccf72c5c0f0e32f5cd9e4da8960e8863dbb4",
  capabilities: Object.freeze(capabilities),
});

// Preload and worker names carry only the main process's verified projection.
const prefix = "savant-release:";
function inherited(): Selection | undefined {
  if (typeof window !== "undefined") return window.savant?.release;
  if (typeof self !== "undefined" && self.name?.startsWith(prefix))
    return JSON.parse(self.name.slice(prefix.length)) as Selection;
}
export let selection = inherited() ?? baseline;
export let release = selection.game;
let started = false;
export function installRelease(approved: Selection) {
  if (started) throw Error("Release changes require restart");
  started = true;
  selection = approved;
  release = approved.game;
}
export function matchesBuild(
  game: Pick<Release, "build" | "version" | "patch"> | undefined,
) {
  return (
    !!game &&
    game.build === release.build &&
    game.patch === release.patch &&
    game.version === release.version
  );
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
export function workerName() {
  return prefix + JSON.stringify(selection);
}
