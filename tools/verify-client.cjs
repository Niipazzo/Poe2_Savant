const path = require("node:path"),
  fs = require("node:fs"),
  { execFileSync } = require("node:child_process");
const base = process.argv[2];
if (
  !base ||
  !path.isAbsolute(base) ||
  path.resolve(base).startsWith(process.cwd() + path.sep)
)
  throw Error("Supply an external temporary directory");
const cwd = fs.mkdtempSync(path.join(base, "savant-external-"));
function run(args, env = {}, work = cwd) {
  execFileSync(process.execPath, args, {
    cwd: work,
    env: { ...process.env, ...env },
    stdio: "inherit",
  });
}
run(
  ["tools/sdk.cjs", path.join(cwd, "node_modules/@savant/runtime")],
  {},
  process.cwd(),
);
for (const name of [
  "tools/capabilities.mjs",
  "tools/consumer.mts",
  "tools/example.mjs",
  "tools/matrix.mjs",
  "test/replay-inputs.json",
  "docs/evidence/framework-v4.json",
]) {
  const target = path.join(cwd, name);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(name, target);
}
run([
  require.resolve("typescript/bin/tsc"),
  "--strict",
  "--noEmit",
  "--module",
  "nodenext",
  "--target",
  "es2023",
  "tools/consumer.mts",
]);
run(["tools/capabilities.mjs"]);
run(["tools/example.mjs"]);
for (const env of [{}, { CEILING: "enabled" }, { NO_EX: "1" }])
  run(["tools/matrix.mjs"], { CEILING: "", NO_EX: "", ...env });
