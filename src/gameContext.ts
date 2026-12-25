import {
  release,
  selection,
  matchesBuild,
  compatibility,
  workerInstallation,
} from "./release";
export { release };
export type EntityId<K extends string> = Readonly<{ kind: K; id: string }>;
export type KnowledgeIdentity = EntityId<"knowledge"> & ScopeIdentity;
export interface ContextSource {
  detect(): Promise<GameVersion | undefined>;
  select(scope: ScopeIdentity): KnowledgeIdentity | undefined;
}
export function gameContext(
  source: ContextSource,
  game: GameVersion | undefined,
  scope: ScopeIdentity,
  item: Partial<ScopeIdentity> = {},
) {
  const rules = knowledgeScope(game, scope);
  const selected = source.select(rules);
  return resolveContext(
    game,
    scope,
    selected && sameScope(selected, rules) ? selected.id : "",
    item,
  );
}
export function sameScope(a: ScopeIdentity, b: ScopeIdentity) {
  return a.patch === b.patch && a.league === b.league;
}
export type GameVersion = Readonly<{
  source?: "client";
  build: string;
  version: string;
  patch: string;
}>;
export type ScopeIdentity = Readonly<{ patch: string; league: string }>;
export type GameContext = GameVersion &
  ScopeIdentity &
  Readonly<{
    unavailable?: readonly string[];
    legalActions?: readonly {
      id: string;
      name: string;
      from: string;
      to: string;
      revision: number;
    }[];
    revision: string;
    key: string;
    error: string | null;
  }>;
export type EvaluationId = Readonly<{ key: string; token: number }>;
export type Scoped<T> = { id: EvaluationId; payload: T };
export function accepts(active: EvaluationId, reply: EvaluationId) {
  return active.token === reply.token && active.key === reply.key;
}
export function scopeError(
  { patch, league }: ScopeIdentity,
  item: Partial<ScopeIdentity> = {},
) {
  if (
    (item.patch && item.patch !== patch) ||
    (item.league && item.league !== league)
  )
    return "Scanned item and active market disagree.";
  if (selection.blocked) return "Unapproved release. Manual Review.";
  if (patch !== release.patch)
    return patch ? "Unverified patch " + patch + "." : "Patch unconfirmed.";
  if (league !== release.league)
    return league ? "Unverified league " + league + "." : "League unconfirmed.";
  return null;
}
export function knowledgeScope(
  game: GameVersion | undefined,
  scope: ScopeIdentity,
): ScopeIdentity {
  if (
    compatibility(game) === "family" &&
    game?.patch === scope.patch &&
    scope.league === release.league
  )
    return { patch: release.patch, league: scope.league };
  return scope;
}
export function resolveContext(
  game: GameVersion | undefined,
  scope: ScopeIdentity,
  revision: string,
  item: Partial<ScopeIdentity>,
): GameContext {
  const { patch, league } = scope;
  const { build = "", version = "" } = game ?? {};
  const rules = knowledgeScope(game, scope);
  const error =
    !matchesBuild(game) || (game?.source === "client" && patch !== game.patch)
      ? game?.source === "client"
        ? "Client " +
          version +
          " detected. Crafting rules cover " +
          release.version +
          ". Manual Review."
        : "Game build unverified. Finish the Steam update and launch the game."
      : ((item.patch && item.patch !== patch
          ? "Scanned item and active market disagree."
          : scopeError(rules, {
              ...(item.league ? { league: item.league } : {}),
            })) ??
        (!revision.trim() ? "No unique compatible knowledge revision." : null));
  return {
    build,
    version,
    patch,
    league,
    revision,
    error,
    key: JSON.stringify([
      build,
      version,
      patch,
      league,
      revision,
      error,
      ...(selection.sequence ? [selection.id] : []),
    ]),
  };
}

export function workerScope(
  id: EvaluationId,
  view: {
    revision: string;
    input?: ScopeIdentity | null | undefined;
  },
  expected: GameVersion = workerInstallation ?? release,
) {
  return (
    !!view.revision &&
    !!view.input &&
    sameScope(view.input, release) &&
    matchesBuild(expected) &&
    id.key ===
      resolveContext(
        expected,
        { patch: expected.patch, league: release.league },
        view.revision,
        {},
      ).key &&
    !selection.blocked
  );
}
