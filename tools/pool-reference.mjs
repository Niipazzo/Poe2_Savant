import { parsePool } from "./parse-pool.mjs";
// Offline reference builder. Parse inert text only. Never evaluate downloaded Lua.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
const [root, revision] = process.argv.slice(2);
if (!root || !/^[a-f0-9]{40}$/.test(revision ?? ""))
  throw Error("Supply parent directory and pinned commit");
const read = (file) =>
  readFileSync(join(root, revision, file + ".lua"), "utf8").replaceAll(
    "\r",
    "",
  );
const { bases, mods } = parsePool(read);
const data = JSON.stringify({ bases, mods });
console.log(
  revision,
  bases.length,
  mods.length,
  createHash("sha256").update(data).digest("hex"),
);
writeFileSync(join(root, revision + ".json"), data);
