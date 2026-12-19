import { z } from "zod";
import type { CurrencyProvider } from "./currencyService";
import { existsSync, readFileSync } from "node:fs";
import { join, basename } from "node:path";
const id = z.string().min(1),
  volume = z.number().positive();
const common = {
  league: id,
  patch: id,
  manifest: id,
  revision: id,
  at: z.int().nonnegative(),
};
const snapshot = z.union([
  z.strictObject({
    ...common,
    pairs: z.array(z.tuple([id, id, volume, volume])),
  }),
  z.strictObject({
    ...common,
    trades: z.array(
      z.strictObject({ base: id, quote: id, sold: volume, received: volume }),
    ),
  }),
]);
type Scope = { manifest: string; revision: string };
export function decodeProvider(
  input: unknown,
  expected: Scope,
): CurrencyProvider {
  const data = snapshot.parse(input);
  if (
    data.manifest !== expected.manifest ||
    data.revision !== expected.revision
  )
    throw Error("Incompatible provider evidence");
  const { league, patch, at } = data;
  const pairs =
    "pairs" in data
      ? data.pairs
      : data.trades.map(
          ({
            base,
            quote,
            sold,
            received,
          }): [string, string, number, number] => [base, quote, sold, received],
        );
  return (scope) =>
    Promise.resolve(
      scope.league === league && scope.patch === patch
        ? { league, patch, at, pairs }
        : null,
    );
}
export function replayRoot(root: string) {
  if (!process.argv.includes("--offline-replay")) return;
  if (!basename(root).startsWith("savant-replay-"))
    throw Error("Use a separate replay profile");
  return root;
}
export function offlineProvider(root: string | undefined, scope: Scope) {
  if (!root) return;
  const path = join(root, "observations.json");
  try {
    if (existsSync(path))
      return decodeProvider(JSON.parse(readFileSync(path, "utf8")), scope);
  } catch {
    /* Unusable observations must not fall through to the live feed. */
  }
  return () => Promise.resolve(null);
}
