const ts = require("typescript"),
  fs = require("fs"),
  path = require("path");
const inventory = require("./exceptions.json");
function check(file, source) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const client =
    file.startsWith("apps/") ||
    /\.tsx$|^(main|preload|desktop)\.ts$/.test(file);
  const adapter =
    /^(desktop|main|preload|windows|builder|captureStore|knowledgeStore|releaseStore|storage-worker|preferences|askSignals|normalized|updates)\.ts$/.test(
      file,
    );
  const findings = [];
  function visit(n) {
    const raw = n.getText(tree);
    const fail = (rule, owner, until) =>
      findings.push({
        file,
        line: 1 + tree.getLineAndCharacterOfPosition(n.getStart(tree)).line,
        rule,
        owner,
        until,
        code: raw.replace(/\s+/g, " "),
      });
    if (
      ts.isStringLiteralLike(n) &&
      !client &&
      !adapter &&
      /^(electron|node:sqlite|.*\/(main|preload|desktop|storage-worker|builder))$/.test(
        n.text,
      ) &&
      (ts.isImportDeclaration(n.parent) ||
        ts.isExportDeclaration(n.parent) ||
        ts.isCallExpression(n.parent))
    )
      fail("domain imports adapter", "workflows", 120);
    if (
      !client &&
      ((ts.isBinaryExpression(n) &&
        [
          ts.SyntaxKind.EqualsEqualsEqualsToken,
          ts.SyntaxKind.ExclamationEqualsEqualsToken,
        ].includes(n.operatorToken.kind)) ||
        ts.isCaseClause(n) ||
        (ts.isCallExpression(n) &&
          /\.(endsWith|startsWith|includes)$/.test(
            n.expression.getText(tree),
          ))) &&
      /["'][^"'\n]*(Orb\b|Omen of|Essence of|action:[a-z]|currency:[a-z]|Metadata\/Items\/Currency)/.test(
        raw,
      )
    )
      fail(
        "content dispatch",
        /^(advancedCrafts|recipes)/.test(file) ? "mechanics" : "currency",
        /^(advancedCrafts|recipes)/.test(file) ? 114 : 115,
      );
    if (
      ts.isBinaryExpression(n) &&
      /^[*/]$/.test(n.operatorToken.getText(tree)) &&
      /\b(price|rate|exchangeRate)\b/i.test(raw) &&
      !/^(conversion|currencyService)\.ts$/.test(file)
    )
      fail("unchecked monetary arithmetic", "currency", 115);
    if (
      client &&
      ts.isCallExpression(n) &&
      /(^|\.)(rank|rankStrategies|recommend|priceInspection|evaluate|chooseStrategy|decide)$/.test(
        n.expression.getText(tree),
      )
    )
      fail("client decision", "workflows", 120);
    if (
      client &&
      ts.isStringLiteralLike(n) &&
      /(^|\/)src\/|packages\/adapters\//.test(n.text) &&
      (ts.isImportDeclaration(n.parent) ||
        ts.isExportDeclaration(n.parent) ||
        ts.isCallExpression(n.parent))
    )
      fail("internal consumer import", "workflows", 167);
    if (
      client &&
      ts.isBinaryExpression(n) &&
      ["*", "/", "??", "||"].includes(n.operatorToken.getText(tree)) &&
      /\b(score|price|converted|sale|amount|profit|weight|fitScore)\b/i.test(
        raw,
      ) &&
      !/[<>]/.test(raw) &&
      !/(?:\?\?|\|\|)\s*["']/.test(raw) &&
      !["??", "||"].includes(n.operatorToken.getText(tree))
    )
      fail("client decision arithmetic", "workflows", 167);
    if (
      client &&
      ts.isBinaryExpression(n) &&
      ["??", "||"].includes(n.operatorToken.getText(tree)) &&
      /\b(price|converted|fitScore|score)\b/.test(n.left.getText(tree)) &&
      ts.isNumericLiteral(n.right)
    )
      fail("client decision fallback", "workflows", 167);
    ts.forEachChild(n, visit);
  }
  visit(tree);
  return findings;
}
function compare(found, allowed, phase) {
  const left = allowed.slice(),
    errors = [];
  for (const f of found) {
    const at = left.findIndex(
      (a) =>
        a.file === f.file &&
        a.code === f.code &&
        a.rule === f.rule &&
        a.owner === f.owner &&
        a.until === f.until &&
        a.until > phase,
    );
    if (at < 0) errors.push(f);
    else left.splice(at, 1);
  }
  return [
    ...errors,
    ...left.map((a) => ({ ...a, rule: "obsolete exception " + a.rule })),
  ];
}
function scan() {
  return ["src", "apps"].flatMap((root) =>
    fs
      .readdirSync(root, { recursive: true })
      .filter((f) => /\.tsx?$/.test(f))
      .map((f) => f.replaceAll("\\", "/"))
      .flatMap((f) =>
        check(
          root === "src" ? f : root + "/" + f,
          fs.readFileSync(path.join(root, f), "utf8"),
        ),
      ),
  );
}
module.exports = { check, scan, compare };
if (require.main === module) {
  for (const e of compare(scan(), inventory, 121)) {
    console.error(
      e.file +
        ":" +
        e.line +
        " " +
        e.rule +
        " (" +
        e.owner +
        " #" +
        e.until +
        ") " +
        e.code,
    );
    process.exitCode = 1;
  }
}
