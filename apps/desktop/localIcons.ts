import { readFileSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";

export function localIcons(home: string) {
  const folder = join(home, "icons");
  const index = new Map<string, string>();
  try {
    const file = join(folder, "index.json");
    if (statSync(file).size > 2_000_000) throw Error("Oversized catalogue");
    const table = z.record(z.string(), z.string().regex(/^[0-9a-f]{64}$/));
    const data = z
      .object({ names: table, ids: table })
      .parse(JSON.parse(readFileSync(file, "utf8")));
    for (const [id, key] of Object.entries(data.ids))
      index.set("id:" + id, key);
    for (const [name, key] of Object.entries(data.names))
      index.set("label:" + name, key);
  } catch {
    /* Local art is optional. */
  }
  return async (request: Request) => {
    const url = new URL(request.url);
    const key =
      index.get("id:" + url.searchParams.get("id")) ??
      index.get("label:" + url.searchParams.get("label"));
    if (url.hostname !== "local" || !key)
      return new Response(null, { status: 404 });
    try {
      const bytes = await readFile(join(folder, key + ".webp"));
      if (
        bytes.length <= 300000 &&
        bytes.toString("ascii", 0, 4) === "RIFF" &&
        bytes.toString("ascii", 8, 12) === "WEBP"
      )
        return new Response(new Uint8Array(bytes), {
          headers: {
            "Content-Type": "image/webp",
            "Cache-Control": "private, max-age=3600",
          },
        });
    } catch {
      /* An incomplete cache uses the same fallback. */
    }
    return new Response(null, { status: 404 });
  };
}
