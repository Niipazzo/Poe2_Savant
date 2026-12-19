import { openClient } from "@savant/runtime";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const root = mkdtempSync(join(tmpdir(), "savant-replay-sdk-"));
let previous;
for (let i = 0; i < 2; i++) {
  const client = await openClient({ root, replay: true });
  try {
    const call = (op, params = {}) =>
      client.request({ version: 1, op, ...params });
    assert.equal((await call("read")).ok, true);
    assert.equal(
      (await client.request({ version: 9, op: "read" })).code,
      "invalid",
    );
    const text =
      "Item Class: Boots\nRarity: Normal\nRough Greaves\n--------\nItem Level: 70";
    const [first, last] = await Promise.all([
      call("inspect", { text }),
      call("inspect", { text }),
    ]);
    assert.ok(first.ok || first.code === "stale");
    assert.ok(last.ok);
    let s = last.state;
    for (let n = 0; s.pending && n < 100; n++) {
      await new Promise((r) => setTimeout(r, 25));
      s = (await call("read")).state;
    }
    assert.equal(s.result.verdict, "Manual Review");
    assert.ok(s.scope && s.token);
    assert.deepEqual(
      (await call("capture", { token: s.token, command: null })).state.capture
        .rows,
      [],
    );
    if (previous !== undefined)
      assert.equal((await call("cancel", { token: previous })).code, "stale");
    previous = s.token;
    assert.equal((await call("cancel", { token: s.token - 1 })).code, "stale");
    assert.equal((await call("cancel", { token: s.token })).state.result, null);
    console.log("Public client passed");
  } finally {
    await client.close();
    await client.close();
  }
}

const first = await openClient({
  root: mkdtempSync(join(tmpdir(), "savant-replay-parallel-")),
  replay: true,
});
const other = await openClient({ root, replay: true });
try {
  const read = { op: "read", version: 1 };
  const a = await first.request(read),
    b = await other.request(read);
  assert.ok(a.ok && b.ok);
  assert.notEqual(a.state.token, b.state.token);
  assert.equal(
    (await other.request({ version: 1, op: "cancel", token: a.state.token }))
      .code,
    "stale",
  );
  const work = first.request({
    version: 1,
    op: "inspect",
    text: "Item Class: Boots\nRarity: Normal\nRough Greaves\n--------\nItem Level: 70",
  });
  await Promise.all([first.close(), first.close(), work]);
  assert.equal((await first.request(read)).code, "unavailable");
  assert.equal((await other.request(read)).state.token, b.state.token);
  console.log("PASS isolated lifecycle");
} finally {
  await Promise.all([first.close(), other.close()]);
}
