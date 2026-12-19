const { check, compare } = require("./boundaries.cjs"),
  assert = require("node:assert/strict");
for (const [file, text] of [
  ["domain.ts", 'import {app} from "electron"'],
  ["domain.ts", 'if(name==="Chaos Orb") apply()'],
  ["fees.ts", "total=amount*rate"],
  ["App.tsx", "rank(items)"],
]) {
  const hit = check(file, text);
  assert.equal(hit.length, 1);
  assert.equal(hit[0].line, 1);
  assert.equal(compare(hit, hit, 112).length, 0);
  assert.ok(compare(hit, hit, 120).length);
  assert.ok(compare(hit.concat(hit), hit, 112).length);
}
assert.deepEqual(check("catalogue.ts", 'const label="Chaos Orb"'), []);
