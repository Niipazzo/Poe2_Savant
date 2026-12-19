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

const ts = require("typescript");
const input = "packages/framework/client.ts";
const program = ts.createProgram([input], {
  target: ts.ScriptTarget.ESNext,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  strict: true,
  skipLibCheck: true,
});
const checker = program.getTypeChecker();
const file = program.getSourceFile(input);
const decls = file.statements.filter(ts.isTypeAliasDeclaration);
const types = decls.map((node) =>
  node.name.text === "Request"
    ? "export type Request = " +
      checker
        .getTypeAtLocation(node)
        .types.map((t) =>
          checker.typeToString(
            t,
            node,
            ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.InTypeAlias,
          ),
        )
        .join(" | ") +
      ";"
    : node.getText(file),
);
const api = [
  'type Profile="Balanced"|"Aggressive"|"Conservative";',
  'type Limits=Record<"trade"|"profit"|"investment"|"roi"|"loss",number>;',
  "type Profiles={active:Profile;units?:Partial<Record<Profile,Partial<Record<keyof Limits,string>>>>}&Record<Profile,Partial<Limits>>;",
  ...types,
  ...ts
    .createSourceFile(
      "capabilities.ts",
      fs.readFileSync("packages/adapters/capabilities.ts", "utf8"),
      ts.ScriptTarget.Latest,
      true,
    )
    .statements.filter((s) =>
      s.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword),
    )
    .map((s) => {
      if (ts.isTypeAliasDeclaration(s)) return s.getText();
      if (!ts.isFunctionDeclaration(s) || !s.type)
        throw Error("Explicit public type required");
      return (
        s
          .getText()
          .split(s.body.getText())[0]
          .trim()
          .replace("export function", "export declare function") + ";"
      );
    }),
  "export type Runtime=Client & {supply(token:number,snapshot:Snapshot|null):Promise<Reply>;close():Promise<void>};",
  "export declare function openClient(options:{root:string;replay?:boolean}):Promise<Runtime>;",
].join("\n");
if (/import\(|\.\.\/|\bz\.|Electron|PricedInspection|BenchState/.test(api))
  throw Error("Private dependency in public declarations");
fs.writeFileSync(path.join(outdir, "node.d.mts"), api);
