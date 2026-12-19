import { release } from "./gameContext";
import { createHash } from "node:crypto";
import { type Pool, reference } from "./pools";
export const versions = [
  [
    release.patch,
    "732031fad4a21147c6f15c3d18cb553a32c1d537",
    "36620264c4d9e0b15935407d1a22e2160badb235619d98db50d9f15f0351f9c4",
  ],
] as const;
// Pools are immutable snapshots. Hash each loaded object once, never infer a
// display rank from a modifier ID or from the number of eligible tiers.
const fingerprints = new WeakMap<Pool, string>();
function fingerprint(book: Pool) {
  let digest = fingerprints.get(book);
  if (!digest) {
    digest = createHash("sha256")
      .update(JSON.stringify({ bases: book.bases, mods: book.mods }))
      .digest("hex");
    fingerprints.set(book, digest);
  }
  return digest;
}
export function reviewedSource(book: Pool) {
  if (book.league !== null || !book.reuse || !book.checked) return false;
  if (book.revision === reference.revision)
    return (
      book.patch === reference.patch &&
      book.source === reference.source &&
      fingerprint(book) === fingerprint(reference)
    );
  const pin = versions.find(([patch]) => patch === book.patch);

  const source =
    "https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/" +
    book.revision +
    "/src/Data";
  return (
    book.source === source &&
    /^[a-f0-9]{40}$/.test(book.revision) &&
    (book.activated || (!!pin && fingerprint(book) === pin[2]))
  );
}

// Trust the validated projection by object identity, never an ID supplied by an import.
const activated = new WeakSet<Pool>();
export function markActive(pool: Pool) {
  activated.add(pool);
}
export function isActivated(pool: Pool) {
  return activated.has(pool);
}
