import { versions } from "./poolTrust";
export { versions, reviewedSource, markActive, isActivated } from "./poolTrust";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { type Pool, reference } from "./pools";
import type { openStorage } from "./storage";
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
