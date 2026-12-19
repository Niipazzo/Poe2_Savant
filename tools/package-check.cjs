const fs = require("fs"),
  ts = require("typescript"),
  path = require("path").posix,
  assert = require("node:assert/strict");
const dirs = [
  "apps/desktop",
  "packages/ui",
  "packages/framework",
  "packages/adapters",
];
function validate(entries) {
  const graph = new Map(dirs.map((d) => [d, new Set()]));
  for (const [file, s] of entries) {
    const home = dirs.find((d) => file.startsWith(d + "/"));
    if (/window\.savant|studio:open|bench:state/.test(s))
      throw Error(file + " forbidden retired dependency");
    const tree = ts.createSourceFile(file, s, ts.ScriptTarget.Latest, true);
    function visit(n) {
      const ref =
        n.moduleSpecifier ??
        (ts.isCallExpression(n) &&
        ["import", "require"].includes(n.expression.getText(tree))
          ? n.arguments[0]
          : ts.isImportTypeNode(n)
            ? n.argument.literal
            : null);
      if (ref) {
        if (!ts.isStringLiteral(ref)) throw Error(file + " dynamic dependency");
        const name = ref.text;
        const dest = name.startsWith(".")
          ? path.normalize(path.join(path.dirname(file), name))
          : name;
        const target = dirs.find((d) => dest === d || dest.startsWith(d + "/"));
        const render =
          home === "packages/ui" || file.startsWith("apps/desktop/renderer/");
        if (target && target !== home) graph.get(home).add(target);
        if (
          (render &&
            ((!target && !/^react(-dom)?(\/|$)/.test(name)) ||
              (target &&
                ![home, "packages/ui", "packages/framework"].includes(
                  target,
                )))) ||
          (target &&
            target !== home &&
            dest !== target &&
            dest !== target + "/index") ||
          (home === "packages/framework" &&
            ((!target &&
              !/^(zod|src\/(framework|parser|pricing|priceDisplay|actionPrograms|financial|sessions))$/.test(
                dest,
              )) ||
              (target && home !== target))) ||
          (name.startsWith(".") && !target && !dest.startsWith("src/")) ||
          name.startsWith("@savant/")
        )
          throw Error(file + " forbidden dependency " + name);
      }
      ts.forEachChild(n, visit);
    }
    visit(tree);
  }
  function walk(d, stack = []) {
    if (stack.includes(d)) throw Error("cycle " + stack.join(" -> "));
    for (const next of graph.get(d)) walk(next, [...stack, d]);
  }
  dirs.forEach((d) => walk(d));
}
for (const bad of [
  [["apps/desktop/renderer/old.ts", "window.savant.read()"]],
  [
    [
      "apps/desktop/renderer/a.ts",
      'import "../../../packages/framework/private"',
    ],
  ],
  [["packages/framework/index.ts", 'export * from "node:sqlite"']],
  [["packages/framework/index.ts", 'import "electron"']],
  [["packages/framework/index.ts", 'import "../../src/preferences"']],
  [
    ["packages/adapters/a.ts", 'import "../../apps/desktop"'],
    ["apps/desktop/b.ts", 'import "../../packages/adapters"'],
  ],
])
  assert.throws(() => validate(bad), /forbidden|cycle/);
validate(
  dirs.flatMap((d) =>
    fs
      .readdirSync(d, { recursive: true })
      .filter((f) => /\.tsx?$/.test(f))
      .map((f) => [
        d + "/" + f.replaceAll("\\", "/"),
        fs.readFileSync(d + "/" + f, "utf8"),
      ]),
  ),
);
require("esbuild").buildSync({
  entryPoints: ["packages/framework/index.ts"],
  bundle: true,
  platform: "browser",
  external: ["node:crypto"],
  write: false,
});
