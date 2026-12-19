import { release } from "./gameContext";
import { parentPort, workerData } from "node:worker_threads";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { files, parsePool } from "../tools/parse-pool.mjs";
import { openUpdates, origin, permission } from "./updates";
import type { Pool } from "./pools";

const port = parentPort!;
const { home, defaults } = workerData as { home: string; defaults: Pool[] };
const path = join(home, "developer-pools.sqlite");
const db = new DatabaseSync(path);
const store = openUpdates(db, path);
const repo = "PathOfBuildingCommunity/PathOfBuilding-PoE2";
const day = 86400000;
let busy = false;
let status = store.get("status") || "Waiting for first check";
function publish() {
  const pools = store
    .active()
    .filter((pool) => pool.patch === release.patch)
    .map((pool) => ({ ...pool, activated: true as const }));
  const list = [
    ...pools,
    ...defaults.filter((d) => !pools.some((p) => p.patch === d.patch)),
  ];
  port.postMessage({
    pools: list,
    view: {
      busy,
      status,
      checked: Number(store.get("checked")),
      canUndo: store.canUndo(),
      history: store.history(),
      versions: list.map((b) => ({
        patch: b.patch,
        revision: b.revision,
        bases: b.bases.length,
        mods: b.mods.length,
      })),
    },
  });
}
async function request(url: string, etag = "") {
  const response = await fetch(url, {
    headers: {
      "User-Agent":
        "PoE2-Savant-Dev/0.1 (+https://github.com/Niipazzo/Poe2_Savant)",
      ...(etag ? { "If-None-Match": etag } : {}),
    },
    signal: AbortSignal.timeout(20000),
    redirect: "error",
  });
  if (!response.ok && response.status !== 304) {
    const retry = response.headers.get("retry-after");
    const until = retry
      ? Number.isFinite(Number(retry))
        ? Date.now() + Number(retry) * 1000
        : Date.parse(retry)
      : 0;
    const reset =
      response.headers.get("x-ratelimit-remaining") === "0"
        ? Number(response.headers.get("x-ratelimit-reset")) * 1000
        : 0;
    store.set(
      "retry",
      String(Math.max(Date.now() + 3600000, until || 0, reset || 0)),
    );
    throw Error("Provider returned " + response.status);
  }
  return response;
}
async function check() {
  const response = await request(
    "https://api.github.com/repos/" +
      repo +
      "/commits?path=src/Data/ModItem.lua&per_page=1",
    store.get("etag"),
  );
  const unchanged = () =>
    store.get("result").startsWith("Quarantined")
      ? store.get("result")
      : "No new export · Current selection retained";
  if (response.status === 304) return unchanged();
  const entries: unknown = await response.json();
  const commit: unknown = Array.isArray(entries) ? entries[0] : null;
  if (
    !commit ||
    typeof commit !== "object" ||
    !("sha" in commit) ||
    typeof commit.sha !== "string" ||
    !/^[a-f0-9]{40}$/.test(commit.sha) ||
    !("commit" in commit)
  )
    throw Error("Invalid upstream response");
  const revision = commit.sha;
  const info = commit.commit as {
    message?: unknown;
    verification?: { verified?: unknown };
  };
  const title =
    typeof info?.message === "string" ? info.message.split("\n")[0] : "";
  const patch = title
    ?.match(
      /^(?:Export (\d+\.\d+(?:\.\d+)?)(?=\s|$)|(\d+\.\d+(?:\.\d+)?) Export\b)/i,
    )
    ?.slice(1)
    .find(Boolean);
  function finish(message: string) {
    store.set("result", message);
    store.set("seen", revision);
    store.set("etag", response.headers.get("etag") ?? "");
    return message;
  }
  const reject = (why: string) =>
    finish(store.log("Quarantined · " + revision.slice(0, 10) + " · " + why));
  if (!patch || info.verification?.verified !== true)
    return reject("Unverified commit or patch");
  if (
    store.get("seen") === revision &&
    !store.get("result").startsWith("Quarantined")
  )
    return finish(unchanged());
  const data = new Map<string, string>();
  for (const name of ["ModItem", ...files]) {
    const part = await request(
      "https://raw.githubusercontent.com/" +
        repo +
        "/" +
        revision +
        "/src/Data/" +
        (name === "ModItem" ? "" : "Bases/") +
        name +
        ".lua",
    );
    const text = (await part.text()).replaceAll("\r", "");
    if (
      text.length > 5000000 ||
      !text.includes("Item data (c) Grinding Gear Games")
    )
      return reject("Unexpected source format");
    data.set(name, text);
  }
  let content;
  try {
    content = parsePool((file) => data.get(file)!);
  } catch {
    return reject("Invalid table format");
  }
  const { mods, bases } = content;
  const raw = data.get("ModItem")!;
  const expected = raw
    .split("\n")
    .filter(
      (l) =>
        /weightVal = \{ [^}]*1/.test(l) && /type = "(Prefix|Suffix)"/.test(l),
    ).length;
  if (
    bases.length < 1500 ||
    new Set(bases.map((b) => b.category)).size < 31 ||
    mods.length < 1400 ||
    expected !== mods.length ||
    !bases.some(
      (b) => b.name === "Rough Greaves" && b.tags.includes("boots"),
    ) ||
    !mods.some(
      (m) =>
        m.group === "MovementVelocity" &&
        m.rules.some(([t, v]) => t === "boots" && v),
    )
  )
    return reject("Incomplete data or unsupported schema");
  const pool: Pool = {
    ...content,
    revision,
    source: origin + revision + "/src/Data",
    league: null,
    patch,
    reuse: permission,
    checked: new Date().toISOString().slice(0, 10),
  };
  const baseline = defaults.find(
    (b) => b.patch === patch && b.revision !== "boots-1",
  );
  return finish(store.install(pool, baseline));
}
async function run(undo = false) {
  if (busy) return;
  const retry = Number(store.get("retry"));
  if (!undo && Date.now() < retry) {
    status = "Retry after " + new Date(retry).toLocaleString();
    publish();
    return;
  }
  busy = true;
  status = undo ? "Restoring previous reference" : "Checking Path of Building";
  publish();
  try {
    status = undo ? store.rollback() : await check();
    if (!undo) store.set("checked", String(Date.now()));
  } catch (error) {
    if (!undo && Number(store.get("retry")) < Date.now())
      store.set("retry", String(Date.now() + 3600000));
    status =
      "Last reference retained · " +
      (error instanceof Error ? error.message : "Check failed");
  } finally {
    busy = false;
    store.set("status", status);
    publish();
  }
}
port.on("message", (cmd: unknown) => {
  if (cmd === "check" || cmd === "undo") void run(cmd === "undo");
});
publish();
function due() {
  if (
    Date.now() - Number(store.get("checked")) >= day &&
    Date.now() >= Number(store.get("retry"))
  )
    void run();
}
setTimeout(due, 5000);
setInterval(due, 3600000);
