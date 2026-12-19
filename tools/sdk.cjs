const { buildSync } = require("esbuild"),
  fs = require("node:fs"),
  path = require("node:path");
const outdir = process.argv[2];
if (!outdir) throw Error("Provide an isolated output directory");
for (const entry of ["node", "worker", "storage-worker"]) {
  const storage = entry === "storage-worker";
  const result = buildSync({
    entryPoints: [(storage ? "src/" : "packages/adapters/") + entry + ".ts"],
    platform: "node",
    bundle: true,
    format: "esm",
    outfile: path.join(outdir, entry + (storage ? ".js" : ".mjs")),
    metafile: true,
  });
  if (
    Object.keys(result.metafile.inputs).some(
      (x) => x.startsWith("apps/") || x.includes("node_modules/react"),
    ) ||
    Object.values(result.metafile.outputs).some((x) =>
      x.imports.some((y) => y.path === "electron"),
    )
  )
    throw Error("Desktop dependency in public runtime");
}
fs.writeFileSync(
  path.join(outdir, "package.json"),
  JSON.stringify({
    name: "@savant/runtime",
    private: true,
    type: "module",
    exports: "./node.mjs",
  }),
);
