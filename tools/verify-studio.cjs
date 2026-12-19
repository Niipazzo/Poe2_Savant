const path = require("node:path");
const fs = require("node:fs");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
const release = path.resolve("release");
const win = path.join(release, "win-unpacked");
const exe = path.join(win, "PoE2 Savant.exe");
const archive = path.join(win, "resources", "app.asar");
const files = [
  exe,
  archive,
  path.join(archive + ".unpacked", "dist", "storage-worker.js"),
  path.join(release, "PoE2-Savant.exe"),
];
const entries = require("@electron/asar")
  .listPackage(archive)
  .map((x) => x.replaceAll("\\", "/"));
for (const name of [
  "studio.html",
  "main.js",
  "studio-preload.cjs",
  "capture-worker.cjs",
  "storage-worker.js",
])
  assert.ok(entries.includes("/dist/" + name));
assert.ok(
  !entries.some(
    (x) =>
      /^\/(developer|test|src|tools|docs)\//.test(x) ||
      (/^\/dist\//.test(x) && /workbench|builder|legacy|\.map$/.test(x)),
  ),
);
const hashes = () =>
  files.map((file) =>
    createHash("sha256").update(fs.readFileSync(file)).digest("hex"),
  );
const original = hashes();
for (const env of [{}, { CEILING: "1" }, { NO_EX: "1" }]) {
  execFileSync(process.execPath, ["tools/matrix.mjs"], {
    stdio: "inherit",
    env: {
      ...process.env,
      SAVANT_TEST_EXE: exe,
      NO_EX: "",
      CEILING: "",
      ...env,
    },
  });
  assert.deepEqual(hashes(), original);
}
console.log(original);
