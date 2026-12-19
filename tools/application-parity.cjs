// Run from the repository root with the two replay matrix.json paths.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const baseline = read("docs/evidence/framework-v4.json");
const summary = {};
for (const [index, mode] of ["regular", "extension"].entries()) {
  const run = read(process.argv[index + 2]);
  assert.deepEqual(run.before, run.after);
  const reference = baseline["verified-" + mode].matrix;
  assert.equal(run.matrix.length, 15);
  const cases = [];
  for (const [i, { name, actual }] of run.matrix.entries()) {
    assert.equal(name, reference[i].name);
    const { scope, ...observed } = actual;
    const { scope: previous, ...expected } = reference[i].actual;
    assert.deepEqual(
      JSON.parse(scope).slice(0, 4),
      JSON.parse(previous).slice(0, 4),
    );
    assert.deepEqual(observed, expected);
    cases.push({
      name,
      verdict: actual.decision,
      reason: actual.reason,
      action: actual.action,
    });
  }
  summary[mode] = { artifacts: run.before, cases };
}
process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
