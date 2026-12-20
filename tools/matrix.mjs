import fs from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createHash, randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const exe = process.env.SAVANT_TEST_EXE;
let page;
async function packaged() {
  const { _electron } = await import("playwright");
  const app = await _electron.launch({
    executablePath: exe,
    args: ["--offline-replay", "--disable-gpu"],
    env: { ...process.env, LOCALAPPDATA: root },
    timeout: 60000,
  });
  page = undefined;
  for (let i = 0; !page && i < 600; i++) {
    page = app.windows().find((p) => p.url().endsWith("studio.html"));
    if (!page) await delay(50);
  }
  if (!page) {
    await app.close();
    throw Error("Workspace unavailable");
  }
  await page.locator("h1").waitFor();
  return {
    request: (cmd) => page.evaluate((c) => window.studio.request(c), cmd),
    close: () => app.close(),
  };
}
const load = (name) => JSON.parse(fs.readFileSync(name, "utf8"));
const { baseline, route, builds } = load("test/replay-inputs.json");
const buildSamples = () => structuredClone(builds);
const mode = process.env.CEILING ? "extension" : "regular";
const oracle = load("docs/evidence/framework-v4.json")["verified-" + mode]
  .matrix;
const digest = (body) => createHash("sha256").update(body).digest("hex");
const root = fs.mkdtempSync(join(tmpdir(), "savant-replay-api-")),
  home = join(root, "PoE2Savant"),
  steam = join(root, "Steam", "steamapps"),
  game = join(steam, "common", "Path of Exile 2");
for (const p of [home, game]) fs.mkdirSync(p, { recursive: true });
const write = (k, b) => fs.writeFileSync(join(home, k), b),
  read = (k) => load(join(home, "knowledge-" + k + ".json"));
write("knowledge-export-request.json", "");
fs.writeFileSync(join(game, "PathOfExileSteam.exe"), "");
const source = {
  source: "https://example.org/fixture",
  verified: true,
  permission: "private-local",
  checked: "2026-12-17",
};
function select(sequence, extra = {}) {
  const build = String(27491293 + Math.max(1, sequence - 1)),
    league = "Replay " + sequence;
  const body = JSON.stringify({
    ...baseline.game,
    build,
    league,
    sequence,
    knowledge: baseline.knowledge,
    capabilities: baseline.capabilities,
    ...extra,
    ...source,
  });
  write("release.json", body);
  write("release-approval.sha256", digest(body));
  fs.writeFileSync(
    join(steam, "appmanifest_2694490.acf"),
    '"appid" "2694490" "StateFlags" "4" "buildid" "' + build + '"',
  );
}
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
function review(status, change, approved = true) {
  const { build, league, manifest, patch, parent } = status;
  const body = JSON.stringify({
    ...source,
    build,
    league,
    manifest,
    patch,
    parent,
    remove: [],
    ...change,
  });
  write("knowledge-review.json", body);
  write("knowledge-approval.json", approved ? digest(body) : "");
}
function install(status, rows, remove = []) {
  const payload = JSON.stringify(rows);
  write("knowledge-replacement.json", payload);
  review(status, { replacement: digest(payload), remove });
}
function records(status) {
  const rows = read("export");
  const base = rows.find(
    (r) => r.kind === "base" && r.name === "Rough Greaves",
  );
  for (const r of rows)
    if (r.definition?.classes.includes("Boots"))
      r.definition.classes.push("class:mantle");
  const starter = rows.find((r) => r.kind === "strategy");
  const common = { requires: [] };
  const strategy = {
    ...starter,
    category: "class:mantle",
    rules: [
      {
        rarity: "Magic",
        met: [],
        missing: [],
        outcome: "progress",
        action: "action:dawn",
        reason: "Keep the existing rolls.",
      },
    ],
  };
  const builds = buildSamples().map((r) => ({
    ...r,
    league: status.league,
    patch: status.patch,
    gameBuild: status.build,
  }));
  const slot = builds.find((r) => r.kind === "archetype").slots[0];
  slot.category = "class:mantle";
  slot.preferences = [{ all: [{ group: "IncreasedLife" }], weight: 4 }];
  rows.push(
    {
      ...common,
      id: "class:mantle",
      kind: "class",
      name: "Mantles",
      grammar: "equipment",
      rareSlots: 2,
    },
    {
      ...base,
      id: "base:mantle",
      name: "Frost Mantle",
      category: "class:mantle",
    },
    ...["obsolete-a", "obsolete-b"].map((id) => ({
      ...common,
      id,
      kind: "currency",
      name: "Old " + id,
    })),
    ...["dust", "moon"].map((id) => ({
      ...common,
      id,
      kind: "currency",
      name: id === "dust" ? "Dawn Dust" : "Moon Coin",
    })),
    {
      ...common,
      kind: "action",
      id: "action:dawn",
      name: "Dawn Rite",
      from: "Magic",
      costs: ["dust", "dust"],
      conditions: { level: 1, categories: ["class:mantle"], tags: ["boots"] },
      effects: [
        { op: "rarity", value: "Rare" },
        { op: "side", value: "Prefix" },
        { op: "force", value: "IncreasedLife" },
      ],
    },
    {
      ...common,
      id: "recipe:mantle",
      kind: "recipe",
      revision: 1,
      category: "class:mantle",
      priority: -5,
      title: "Mantle",
      goal: "Life",
      minimum: 1,
      stopAt: ["Rare"],
      stop: "Inspect",
      recovery: { onUnavailable: "stop", reason: "Recheck inputs" },
      steps: [
        {
          rarity: "Magic",
          instruction: "Use Dawn Rite",
          alternatives: [{ action: "action:dawn", inputs: [] }],
        },
      ],
    },
    { ...strategy, id: "strategy:one", priority: -1 },
    {
      ...strategy,
      id: "strategy:two",
      priority: 1,
      rules: [{ ...strategy.rules[0], action: "action:regal" }],
    },
    ...builds,
  );
  return rows;
}
const text = route.pair
  .replace("Class: Boots", "Class: Mantles")
  .replace("Rough Greaves", "Frost Mantle");

let client,
  s,
  seen = [];
async function command(op, fields = {}) {
  const reply = await client.request({
    version: 1,
    op,
    ...(op === "read" || op === "inspect" ? {} : { token: s.token }),
    ...fields,
  });
  assert.ok(reply.ok, op + " " + reply.message);
  s = reply.state;
  if (op !== "read" && s.pending) {
    for (let i = 0; s.pending && i < 300; i++) {
      await delay(20);
      await command("read");
    }
    assert.ok(!s.pending && !s.error, s.error ?? "Pending");
  }
  return s;
}
async function restart() {
  if (client) await client.close();
  client = exe
    ? await packaged()
    : await (
        await import("@savant/runtime")
      ).openClient({ root, replay: true });
  await command("read");
}
const scan = (text) => command("inspect", { text });
const change = (commandBody) =>
  command(["start", "stop"].includes(commandBody.op) ? "session" : "step", {
    id: s.session?.id ?? null,
    revision: s.session?.revision ?? 0,
    ...(["start", "stop"].includes(commandBody.op)
      ? { action: commandBody.op }
      : { command: commandBody }),
  });
async function verify(name, item) {
  await scan(item);
  const r = s.result,
    o = oracle[seen.length];
  assert.equal(o.name, name);
  const a = o.actual;
  const result = {
    name,
    verdict: r.verdict,
    reason: r.reason,
    amount: r.amount,
    unit: r.unit,
    action: r.action,
    confidence: r.confidence,
    fit: r.fit.length,
    strategy: r.strategy,
    targets: r.targets,
    stop: r.stop,
    options: r.options.map((x) => [x.id, x.cost]),
    ranked: r.routes.map((x) => x.key),
  };
  const expected = {
    name,
    verdict: a.decision,
    reason: a.reason.replace(
      "Add a sell-now estimate in Crafting → Item prices.",
      "A sell-now estimate is required before advising.",
    ),
    amount: a.amount,
    unit: a.unit,
    action: a.action,
    confidence: a.confidence,
    fit: a.fit,
    strategy: a.strategy,
    targets: a.targets,
    stop: a.stop,
    options: a.options ?? [],
    ranked: a.ranked,
  };
  assert.deepEqual(result, expected);
  if (page) {
    await page.waitForFunction(
      ({ verdict, reason, price }) => {
        const badge = document.querySelector("[data-verdict]");
        return (
          badge?.dataset.verdict === verdict &&
          badge.querySelector("p")?.textContent === reason &&
          document.querySelector(".amount")?.textContent === price
        );
      },
      { ...expected, price: r.price },
    );
    const action = r.plans.find((p) => p.id === expected.action);
    if (action) {
      const card = page
        .locator("article")
        .filter({ hasText: action.name })
        .first();
      await card.waitFor();
      assert.ok((await card.textContent()).includes(action.formatted.cost));
    }
  }
  if (name === "league only") {
    assert.ok(s.session.pin);
    assert.equal(s.session.target, "IncreasedLife");
    assert.deepEqual(
      s.session.events.map((e) => e.cost),
      [7, 8],
    );
  }
  if (name.startsWith("profitable")) {
    assert.deepEqual(
      r.plans.map((x) => [x.id, x.profit, x.expected, x.loss]),
      [
        ["action:light", 67.5, 12.5, 0],
        ["action:heavy", 40, 20, 25],
      ],
    );
    assert.equal(r.plans[0].cost, 10);
    assert.ok(r.plans[0].recovery?.tier);
  }
  if (name === "risk veto")
    assert.deepEqual(
      r.plans.map((x) => x.loss),
      [50, 50],
    );
  seen.push(result);
  console.log(mode, name, r.verdict);
}
async function patch(risk = false, clean = false) {
  const currency = (id, name) => ({ kind: "currency", id, name });
  const modifier = (name, side, value, weight) => {
    const common = { name, group: name, side, level: 1, tags: [] };
    const ranges = [[value, value]];
    return {
      id: "mod:" + name,
      kind: "modifier",
      definition: {
        ...common,
        classes: ["Relics"],
        pattern: "+# to " + name,
        ranges,
      },
      tier: {
        ...common,
        id: name,
        adds: [],
        rules: [["relic", true]],
        lines: ["+" + value + " to " + name],
        bounds: ranges,
        weight: { kind: "confirmed", value: weight },
      },
    };
  };
  const action = (id, count) => ({
    kind: "action",
    name: "Shape " + id,
    id: "action:" + id,
    from: "Tempered",
    conditions: { categories: ["Relics"], level: 1, tags: ["relic"] },
    costs: Array(count).fill("solar"),
    coverage: { ids: ["Spark", "Shade"], source: "Reviewed fixture" },
    effects: [
      { op: "side", value: "Prefix" },
      { op: "add", value: 0 },
    ],
  });
  const inventory = [
    {
      id: "class:relic",
      kind: "class",
      name: "Relics",
      grammar: "equipment",
      rareSlots: 2,
      states: [
        {
          rarity: "Tempered",
          Prefix: 1,
          Suffix: 2,
          named: false,
          transitions: [],
        },
      ],
    },
    { id: "tag:relic", kind: "tag", name: "relic" },
    {
      id: "base:relic",
      kind: "base",
      name: "Silver Relic",
      defence: "Armour",
      category: "Relics",
      tags: ["relic"],
    },
    currency("solar", "Solar Flake"),
    ...(clean ? [] : [currency("coin", "Exalted Orb")]),
    currency("moon", "Moon Coin"),
    modifier("Ward", "Suffix", 5, 1),
    modifier("Spark", "Prefix", 8, risk ? 1 : 3),
    modifier("Shade", "Prefix", 1, 1),
    action("light", 1),
    action("heavy", 2),
  ].map((r) => ({ ...r, requires: [] }));
  // A second independent roll container opens recovery only after a primary roll.
  const state = inventory[0].states[0];
  state.Prefix = 0;
  state.Suffix = 1;
  state.containers = [
    { id: "primary", groups: ["Spark", "Shade"], limit: 1 },
    { id: "recovery", groups: ["Glow"], limit: 1, requires: "primary" },
  ];
  const light = inventory.find((r) => r.id === "action:light");
  light.coverage.follow = { tier: "Shade", action: "action:recover" };
  inventory.push(
    { ...modifier("Glow", "Suffix", 4, 1), requires: [] },
    {
      ...action("recover", 1),
      requires: [],
      coverage: { ids: ["Glow"], source: "Reviewed fixture" },
      effects: [
        { op: "side", value: "Suffix" },
        { op: "add", value: 0 },
      ],
    },
  );
  if (process.env.CEILING) {
    for (const a of inventory.filter((r) => r.kind === "action"))
      a.effects.unshift({ op: "ceiling", version: 1, value: 1 });
    const decoy = modifier("Glare", "Prefix", 6, 1);
    decoy.tier.level = decoy.definition.level = 2;
    inventory.push({ ...decoy, requires: [] });
    state.containers[0].groups.push("Glare");
  }
  if (clean) {
    for (const a of inventory.filter((x) => x.kind === "action"))
      a.effects = [
        {
          op: "place",
          version: 2,
          value: a.id === "action:recover" ? "recovery" : "primary",
        },
      ];
    const common = {
      league: "Replay 4",
      patch: "2.0",
      gameBuild: "27491296",
      requires: [],
      interactions: [],
      evidence: {
        verified: true,
        checked: "2026-12-17",
        source: "https://example.org/relic",
      },
    };
    inventory.push(
      {
        ...common,
        kind: "archetype",
        id: "archetype:star",
        name: "Star",
        slots: [
          {
            category: "Relics",
            tags: ["relic"],
            minimumLevel: 1,
            preferences: [
              { all: [{ group: "Spark", alternatives: ["Ward"] }], weight: 5 },
            ],
          },
        ],
      },
      {
        ...common,
        kind: "build",
        id: "build:star",
        name: "Stargazer",
        profile: { stage: "maps", budget: 10, unit: "moon" },
        archetype: "archetype:star",
        viability: { state: "nerfed", factor: 0.6 },
      },
    );
  }
  const payload = JSON.stringify(inventory);
  write("knowledge-package.json", payload);
  select(risk ? 5 : 4, {
    patch: "2.0",
    version: "2.0.0",
    format: "catalogue-v1",
    knowledge: digest(payload),
    capabilities: [
      "inspection",
      "market",
      "crafting",
      ...(clean ? ["builds"] : []),
    ],
  });
  const input = [
    "Item Class: Relics",
    "Rarity: Tempered",
    "Silver Relic",
    "--------",
    "Item Level: 70",
    "--------",
    '{ Suffix Modifier "Ward" (Tier: 1) }',
    "+5 to Ward",
  ].join("\n");
  const hit = input + '\n{ Prefix Modifier "Spark" (Tier: 1) }\n+8 to Spark';
  const miss = input + '\n{ Prefix Modifier "Shade" (Tier: 1) }\n+1 to Shade';

  await restart();
  if (s.session) await change({ op: "stop" });
  const status = read("status");
  assert.equal(read("export").length, inventory.length);
  const pairs = [
    ["solar", "moon", 100, 1000],
    ...(clean ? [] : [["coin", "moon", 500, 500]]),
  ];
  const at = Date.now();
  function observe(alt, override = {}) {
    fs.writeFileSync(
      join(root, "observations.json"),
      JSON.stringify({
        manifest: status.manifest,
        revision: status.revision,
        league: status.league,
        patch: status.patch,
        at,
        ...(alt
          ? {
              trades: pairs.map(([base, quote, sold, received]) => ({
                base,
                quote,
                sold,
                received,
              })),
            }
          : { pairs }),
        ...override,
      }),
    );
  }
  observe(false);
  const restored = miss + '\n{ Suffix Modifier "Glow" (Tier: 1) }\n+4 to Glow';

  await restart();
  if (clean) {
    assert.ok(s.unresolved);
    await command("profile", {
      account: "moon",
      display: "solar",
      profile: "Balanced",
      limits: s.limits,
    });
  } else {
    // Denominate this fixture's original limits explicitly before changing account.
    await command("profile", {
      account: "coin",
      display: "coin",
      profile: "Balanced",
      limits: s.limits,
    });
    await command("reference", { account: "moon", display: "moon" });
  }
  function assertSale(amount, valuationReason, verdict) {
    const { confidence } = s.result;
    const actual = {
      amount: s.result.amount,
      confidence,
      valuationReason: s.result.valuationReason,
      verdict: s.result.verdict,
    };
    const expected = {
      amount,
      confidence: valuationReason ? "Low" : "Supported",
      valuationReason,
      verdict,
    };
    assert.deepEqual(actual, expected);
    assert.throws(() =>
      assert.deepEqual(
        { ...actual, confidence: confidence === "Low" ? "Supported" : "Low" },
        expected,
      ),
    );
  }
  async function record(text, value) {
    await scan(text);
    const fields = {
      purpose: "Sale",
      key: randomUUID(),
      currency: "moon",
      value,
      note: "Synthetic sale",
    };
    await command("record", fields);
    assert.equal(
      (
        await client.request({
          version: 1,
          op: "record",
          token: s.token,
          ...fields,
        })
      ).ok,
      false,
    );
  }
  if (clean) {
    await scan(input);
    assertSale(null, "Missing current sale evidence", "Manual Review");
  }
  await record(input, 40);
  await record(hit, risk || clean ? 200 : 130);
  if (!clean && !risk) await verify("partial evidence", input);
  await record(miss, 10);
  if (!clean && !risk) await verify("missing recovery", input);
  await record(restored, risk || clean ? 25 : 90);
  if (clean) {
    await restart();
    await scan(input);
    assert.equal(s.result.price, "4 Solar Flake");
    assert.equal(s.builds[0].factor, 0.6);
    assert.ok(!s.result.fit.includes("Stargazer"));
    await command("buildProfile", {
      profile: { stage: "maps", budget: 9, unit: "moon" },
    });
    assert.ok(!s.result.fit.includes("Stargazer"));
    await command("buildProfile", {
      profile: { stage: "maps", budget: 10, unit: "moon" },
    });
    assert.ok(s.result.fit.includes("Stargazer"));
    assert.deepEqual(s.result.fitDetails, [
      { id: "build:star", score: 3, missing: [] },
    ]);
    const shape = s.result.options.find((x) => x.id === "action:light");
    assert.equal(shape?.cost, 10, JSON.stringify(s.result.options));
    const decision = {
      verdict: s.result.verdict,
      fit: s.result.fitDetails,
      cost: shape.cost,
      sale: s.result.amount,
    };
    const expected = {
      verdict: "Craft",
      fit: [{ id: "build:star", score: 3, missing: [] }],
      cost: 10,
      sale: 40,
    };
    assert.deepEqual(decision, expected);
    const plan = () => s.result.plans.find((x) => x.id === "action:light");
    // 75% hit at 200, otherwise recover for 25. Spend 10 plus 25% of 10.
    assert.equal(plan().profit, 103.75);
    assert.equal(plan().expected, 12.5);
    if (!page) {
      const sdk = await import("@savant/runtime");
      const scoped = {
        manifest: s.manifest,
        league: s.knowledge.league,
        patch: s.knowledge.patch,
        revision: s.knowledge.revision,
      };
      const standalone = sdk.evaluateBuilds(
        scoped,
        "maps",
        10,
        ["Ward"],
        [
          {
            id: "build:star",
            stage: "maps",
            budget: 10,
            unit: "moon",
            goals: [{ alternatives: ["Spark", "Ward"], weight: 5 }],
            state: "nerfed",
            factor: 0.6,
          },
        ],
        [],
        at,
        "moon",
      );
      assert.deepEqual(
        standalone.map(({ id, score, missing }) => ({ id, score, missing })),
        decision.fit,
      );
      const craft = sdk.simulate(
        {
          rarity: "Tempered",
          category: "Relics",
          tags: ["relic"],
          level: 70,
          containers: state.containers.map((c) => ({ ...c, installed: [] })),
        },
        {
          id: light.id,
          name: light.name,
          from: light.from,
          costs: light.costs,
          conditions: light.conditions,
          effects: light.effects,
        },
        { solar: 10 },
        { Spark: 3, Shade: 1 },
      );
      assert.equal(craft.cost, decision.cost);
      assert.deepEqual(
        craft.outcomes.map((x) => x.mass),
        [0.75, 0.25],
      );
      assert.equal(
        sdk.valueMarket(
          [
            {
              kind: "sale",
              id: "receipt",
              source: "fixture",
              at,
              unit: "moon",
              value: 40,
            },
          ],
          "moon",
          at,
          "net",
          0.1,
        ).amount,
        36,
      );
    }
    assert.throws(() => assert.deepEqual({ ...decision, cost: 11 }, expected));
    await command("valuation", { policy: "net", fee: 0.1 });
    assert.equal(s.result.amount, 36);
    assert.equal(plan().profit, 92.125);
    const key = randomUUID();
    await command("record", {
      purpose: "As-is",
      key,
      currency: "moon",
      value: 36,
      note: "Conflicting gross assessment",
    });
    assertSale(null, "Conflicting sale evidence", "Manual Review");
    await command("record", {
      purpose: "As-is",
      corrects: "receipt:" + key,
      key: randomUUID(),
      currency: "moon",
      value: 40,
      note: "Matching gross assessment",
    });
    assert.equal(s.result.amount, 36);
    assertSale(36, "", "Craft");
    assert.equal(decision.sale - s.result.amount, 4);
    assert.equal(plan().profit, 92.125);
    assert.equal(plan().expected, 12.5);
    await command("valuation", { policy: "gross", fee: 0 });
    assert.equal(s.result.amount, 40);
    assert.equal(s.result.verdict, "Craft");
    await command("quote", { from: "solar", to: "moon", amount: 2 });
    assert.equal(s.quote.amount, 20);
    await command("quote", { from: "moon", to: "solar", amount: 20 });
    assert.equal(s.quote.amount, 2);
    for (const override of [{ at: 1 }, { league: "other" }, { pairs: [] }]) {
      observe(false, override);
      await restart();
      await scan(input);
      await command("quote", { from: "solar", to: "moon", amount: 2 });
      const stale = override.at === 1;
      const { amount, confidence, trusted, reason } = s.quote;
      assert.deepEqual(
        { amount, confidence, trusted, reason },
        {
          amount: stale ? 20 : null,
          confidence: stale ? "Single route" : "Unpriced",
          trusted: false,
          reason: stale ? "Stale" : "Missing",
        },
      );
      assertSale(40, "", "Manual Review");
      assert.equal(s.result.reason, "Unverified cost");
      assert.equal(
        s.result.options.find((x) => x.id === "action:light")?.cost,
        null,
      );
    }
    observe(false);
    await restart();
    await scan(input);
    if (!page) {
      const provider = {
        manifest: s.manifest,
        league: s.knowledge.league,
        patch: s.knowledge.patch,
        revision: s.knowledge.revision,
        at,
        expiresAt: at + 3600000,
        source: "Alternate",
        pairs,
      };
      assert.equal(
        (await client.supply(s.token, { ...provider, manifest: "obsolete" }))
          .ok,
        false,
      );
      const swapped = await client.supply(s.token, provider);
      assert.ok(swapped.ok);
      s = swapped.state;
      assert.equal(
        (await client.supply(s.token, { ...provider, at: provider.at - 1 })).ok,
        false,
      );
      await command("quote", { from: "solar", to: "moon", amount: 2 });
      assert.equal(s.quote.source, "Alternate");
      assert.equal(s.quote.amount, 20);
    } else {
      observe(true);
      await restart();
      await scan(input);
      assert.equal(s.result.amount, 40);
    }
    const stable = s.knowledge.revision;
    review(read("status"), { rollback: "f".repeat(64) });
    await command("read");
    assert.equal(
      (
        await client.request({
          version: 1,
          op: "activate",
          token: s.token,
          digest: s.review?.digest ?? "f".repeat(64),
        })
      ).ok,
      false,
    );
    await command("read");
    assert.equal(s.knowledge.revision, stable);
    await command("quote", { from: "solar", to: "moon", amount: 2 });
    assert.equal(s.quote.amount, 20);
    if (!page) assert.equal(s.quote.source, "Alternate");
    if (page) {
      const nav = page.getByRole("navigation");
      await nav.getByText("Market").click();
      await page.locator('[name="amount"]').fill("20");
      await page.getByRole("button", { name: "Convert", exact: true }).click();
      await page.getByText(/20 moon .* 2 solar/).waitFor();
      await page.locator('[name="purpose"]').selectOption("As-is");
      await page.locator('[name="value"]').fill("39");
      await page.locator('[name="note"]').fill("Fixture estimate");
      await page.getByText("Record evidence").click();
      await page
        .locator("article")
        .filter({ hasText: "Fixture estimate" })
        .getByText("Correct")
        .click();
      await page.locator('[name="value"]').fill("40");
      await page.locator('[name="note"]').fill("Updated estimate");
      await page.getByText("Save correction").click();
      await page.getByText(/Updated estimate/).waitFor();
      await nav.getByText("Sessions").click();
      await page.getByText("Start session").click();
      await page.getByText("Stop session").click();
      await page.locator("details summary").first().waitFor();
      await restart();
      await command("history", { offset: 0 });
      assert.ok(
        s.history[0].sales.some(
          (x) => x.amount === 40 && x.currency === "moon",
        ),
      );
      await scan(input);
      assert.ok(
        s.observations.some((x) => x.note === "Updated estimate" && x.corrects),
      );
    }
    await scan(input);
    await change({ op: "start" });
    await scan(hit);
    assert.ok(s.session?.pending);
    const prior = {
      token: s.token,
      id: s.session.id,
      revision: s.session.revision,
    };
    const replace = (seq) => {
      const body = JSON.stringify(inventory);
      write("knowledge-package.json", body);
      select(seq, {
        patch: "2.0",
        version: "2.0.0",
        format: "catalogue-v1",
        knowledge: digest(body),
        capabilities: ["inspection", "market", "crafting"],
      });
    };
    inventory.splice(
      0,
      inventory.length,
      ...inventory.filter((x) => !["archetype", "build"].includes(x.kind)),
    );
    inventory.splice(
      inventory.findIndex((x) => x.id === "moon"),
      1,
    );
    state.containers[0].id = "replacement";
    state.containers[1].requires = "replacement";
    for (const a of inventory.filter((x) => x.kind === "action"))
      if (a.effects[0].value === "primary") a.effects[0].value = "replacement";
    inventory.splice(
      inventory.findIndex((x) => x.id === "action:heavy"),
      1,
    );
    replace(6);
    if (!page) {
      const sdk = await import("@savant/runtime");
      const body = fs.readFileSync(join(home, "release.json"), "utf8");
      const pack = fs.readFileSync(
        join(home, "knowledge-package.json"),
        "utf8",
      );
      const compare = (confirmed = []) =>
        sdk.compareRelease(
          payload,
          body,
          pack,
          {
            sequence: 4,
            id: status.manifest,
            game: {
              league: status.league,
              patch: "2.0",
              version: "2.0.0",
              build: "27491296",
            },
            capabilities: ["inspection", "crafting", "market", "builds"],
          },
          confirmed,
        );
      assert.ok(compare().missing.includes("moon"));
      const effects = compare(["moon"]);
      assert.deepEqual(effects.removed, ["moon"]);
      assert.ok(effects.changed.includes("class:relic"));
      assert.ok(effects.missing.includes("action:heavy"));
      assert.deepEqual([...effects.affected].sort(), [
        "action:recover",
        "base:relic",
        "build:star",
      ]);
      assert.throws(() => compare(["solar"]));
      assert.throws(() =>
        sdk.compareRelease(payload, body, pack + " ", {
          sequence: 4,
          id: status.manifest,
        }),
      );
    }
    await restart();
    assert.ok(s.unresolved);
    await scan(input);
    assert.equal(s.result.verdict, "Manual Review");
    assert.ok(s.session?.pending);
    assert.equal(s.session.id, prior.id);
    assert.equal(s.builds.length, 0);
    for (const token of [prior.token, s.token]) {
      const denied = await client.request({
        version: 1,
        op: "step",
        token,
        id: s.session.id,
        revision: s.session.revision,
        command: {
          op: "confirm",
          currency: "moon",
          quantity: 1,
          cost: 1,
          explicit: true,
        },
      });
      assert.equal(denied.ok, false);
    }
    await restart();
    assert.equal(s.session.id, prior.id);
    assert.ok(s.session.pending);
    inventory.find((x) => x.kind === "action").effects[0].version = 999;
    replace(7);
    await restart();
    assert.ok(s.knowledge.blocked);
    assert.match(s.knowledge.detail, /999/);
    const marketOnly = JSON.stringify(
      inventory.filter((x) => x.kind === "currency"),
    );
    write("knowledge-package.json", marketOnly);
    select(8, {
      patch: "2.0",
      version: "2.0.0",
      format: "catalogue-v1",
      knowledge: digest(marketOnly),
      capabilities: ["market"],
    });
    await restart();
    assert.deepEqual(s.capabilities, ["market"]);
    assert.equal(
      (await client.request({ version: 1, op: "inspect", text: input })).code,
      "unsupported",
    );
    if (page)
      assert.ok(
        await page
          .getByRole("navigation")
          .getByText("Inspect", { exact: true })
          .isDisabled(),
      );
    const inspectOnly = JSON.stringify(
      inventory.filter((x) => x.kind !== "action"),
    );
    write("knowledge-package.json", inspectOnly);
    select(9, {
      patch: "2.0",
      version: "2.0.0",
      format: "catalogue-v1",
      knowledge: digest(inspectOnly),
      capabilities: ["inspection"],
    });
    await restart();
    await scan(input);
    assert.equal(s.result.verdict, "Manual Review");
    assert.equal(s.result.amount, null);
    assert.equal(s.asks, null);
    assert.equal(s.result.options.length, 0);
    assert.equal(
      (
        await client.request({
          version: 1,
          op: "quote",
          token: s.token,
          from: "solar",
          to: "solar",
          amount: 1,
        })
      ).code,
      "unsupported",
    );
    return;
  }
  if (risk) {
    await verify("risk veto", input);
    return;
  }
  await verify("profitable", input);
  observe(true);
  await restart();
  await verify("profitable alternate provider", input);
  await verify("sell", restored);
}
async function run() {
  if (process.env.NO_EX) {
    await patch(false, true);
    return;
  }
  select(1);
  await restart();
  await verify("baseline", route.pair);
  const first = read("status");
  await scan(route.start);
  await change({ op: "start" });
  await scan(route.fast);
  await change({
    op: "confirm",
    currency: "Orb of Transmutation",
    quantity: 1,
    cost: 7,
    explicit: true,
  });
  await change({ op: "correct", step: 1, cost: 8 });
  await scan(route.fast);
  await change({ op: "route", pin: s.result.routes[0].key });
  await change({
    op: "target",
    target: { group: "IncreasedLife", label: "Life" },
  });
  await command("rates", { raw: "Regal Orb,4,Ex" });
  select(2);
  await restart();
  await verify("league only", route.pair);
  select(3);
  await restart();
  const seed = read("status"),
    rows = records(seed);
  rows.push({
    ...rows.find((r) => r.id === "build:plain"),
    id: "build:competition",
    name: "Challenger",
    viability: { state: "ignored" },
  });
  install(seed, rows);

  await restart();
  const next = read("status");
  assert.equal(next.status, "Activated");
  const ex = "Metadata/Items/Currency/CurrencyAddModToRare";
  const pairs = [
    ["dust", "moon", 100, 200],
    [ex, "moon", 1000, 500],
  ];
  const at = Date.now();
  function observations(s, alternate = false) {
    const body = {
      league: s.league,
      patch: s.patch,
      manifest: s.manifest,
      revision: s.revision,
      at,
      ...(alternate
        ? {
            trades: pairs.map(([base, quote, sold, received]) => ({
              base,
              quote,
              sold,
              received,
            })),
          }
        : { pairs }),
    };
    fs.writeFileSync(join(root, "observations.json"), JSON.stringify(body));
  }
  observations(next);

  await restart();
  await command("reference", { account: "moon", display: "moon" });
  await verify("expanded", text);
  observations(next, true);
  await restart();
  await verify("second provider", text);
  const remove = rows
    .filter(
      (x) =>
        x.kind === "modifier" &&
        [x.tier?.group, x.definition?.group].includes("IncreasedLife"),
    )
    .map((x) => ({ id: x.id, reason: "removed" }));
  assert.equal(remove.length, 9);
  review(next, { remove }, false);
  await command("read");
  const affected = s.review.changes
    .filter((x) => x.startsWith("Affected · build:"))
    .map((x) => x.split(" · ")[1])
    .sort();
  const expectedBuilds = ["build:competition", "build:echo", "build:plain"];
  assert.deepEqual(affected, expectedBuilds);
  assert.throws(() => assert.deepEqual(affected.slice(1), expectedBuilds));
  const altered = structuredClone(rows);
  altered.find((r) => r.id === "strategy:one").priority = 10;
  const builds = altered.filter((r) => r.kind === "build");
  builds[0].viability = { state: "ignored" };
  builds[1].viability = { state: "nerfed", factor: 0.5 };
  builds.find((r) => r.id === "build:competition").viability = {
    state: "active",
  };
  altered.find((r) => r.id === "dust").label = "Dawn Powder";
  install(next, altered);
  write("knowledge-approval.json", "");
  await command("read");
  assert.ok(s.review?.changes.some((x) => x.includes("nerfed")));
  assert.ok(s.review.changes.some((x) => x.includes("ignored")));
  assert.equal(
    (
      await client.request({
        version: 1,
        op: "approve",
        token: s.token,
        digest: "0".repeat(64),
      })
    ).ok,
    false,
  );
  if (page) {
    await page.getByRole("navigation").getByText("Knowledge").click();
    await page.getByText("Recheck build").click();
    await page.getByText("Approve reviewed changes").click();
    await page.getByText("Activate approved changes").waitFor();
    await command("read");
  } else await command("approve", { digest: s.review.digest });

  const before = s.token;
  await command("activate", { digest: s.review.digest });
  assert.notEqual(s.token, before);
  assert.equal(
    (await client.request({ version: 1, op: "cancel", token: before })).code,
    "stale",
  );
  assert.equal(s.knowledge.status, "Activated");
  const revised = read("status");
  observations(revised, true);
  await restart();
  await verify("priority", text);
  observations(next, true);
  review(revised, { rollback: next.snapshot });
  await restart();
  await verify("compatible rollback", text);
  const tier = rows.find((r) => r.tier?.group === "IncreasedLife");
  tier.tier.weight = { kind: "confirmed", value: 0 };
  rows.find((r) => r.kind === "interaction").valid = false;
  install(
    next,
    rows,
    ["action:dawn", "obsolete-a", "obsolete-b"].map((id) => ({
      id,
      reason: "removed",
    })),
  );

  await restart();
  const update = read("status");
  observations(update, true);
  await restart();
  await verify("retired", text);
  review(update, { rollback: first.snapshot });
  await restart();
  await verify("incompatible rollback", text);
  review(update, { replacement: "0".repeat(64) });
  await restart();
  await verify("failed activation", text);
  await patch();
  await patch(true);
  assert.equal(seen.length, 15);
}
try {
  await run();
  console.log(
    "PASS",
    process.env.NO_EX
      ? "no Ex, retired reference and unsupported effect"
      : mode + " " + seen.length + " " + digest(JSON.stringify(seen)),
  );
} finally {
  await client?.close();
}
