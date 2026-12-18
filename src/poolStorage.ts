import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { type Pool, reference } from "./pools";
import type { openStorage } from "./storage";
export const versions = [
  [
    "1.0",
    "732031fad4a21147c6f15c3d18cb553a32c1d537",
    "36620264c4d9e0b15935407d1a22e2160badb235619d98db50d9f15f0351f9c4",
  ],
  [
    "0.5.5",
    "49e93925dcb79024175c58d25befadab67b4dd44",
    "44c6e3bf7ceee39388d1c872899676a7f0063c77a15c60082f2c45b8db996b96",
  ],
] as const;
export async function loadPools(
  home: string,
  db: Awaited<ReturnType<typeof openStorage>>,
) {
  const pools: Pool[] = [];
  for (const [patch, revision, hash] of versions) {
    const id = "savant:pool:1:" + hash;
    const source =
      "https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/" +
      revision +
      "/src/Data";
    const reuse = "Private local reference · redistribution unverified";
    const checked = "2026-12-17";
    const existing = await db.get("modifier", id);
    const data =
      existing?.kind === "modifier"
        ? existing.metadata.data
        : await readFile(
            join(home, "pool-" + revision + ".json"),
            "utf8",
          ).catch(() => null);
    if (
      typeof data !== "string" ||
      createHash("sha256").update(data).digest("hex") !== hash
    )
      continue;
    // Only these exact, reviewed payloads can be decoded. Keep the revision and scope immutable.
    const snapshot = JSON.parse(data) as Pick<Pool, "bases" | "mods">;
    const row = {
      kind: "modifier" as const,
      id,
      classification: "PoolReference",
      source,
      patch,
      verified: false,
      metadata: {
        data,
        revision,
        hash,
        checked,
        reuse,
        league: "general",
        weights: "unknown",
      },
    };
    if (existing && JSON.stringify(existing) !== JSON.stringify(row)) continue;
    if (!existing) await db.save([row]);
    pools.push({
      ...snapshot,
      revision,
      checked,
      patch,
      league: null,
      source,
      reuse,
    });
  }
  if (!pools.some((b) => b.patch === reference.patch)) pools.push(reference);
  return pools;
}
