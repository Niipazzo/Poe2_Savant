// Run from the isolated Windows build directory after npm run build.
const fs = require("node:fs"),
  path = require("node:path"),
  hash = require("node:crypto").createHash,
  assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { _electron } = require("playwright");
const { buildSync } = require("esbuild");
const { join, resolve } = path;
const digest = (value) => hash("sha256").update(value).digest("hex");
const root = fs.mkdtempSync(
  join(require("node:os").tmpdir(), "savant-replay-"),
);
console.log(root);
const home = join(root, "PoE2Savant"),
  steam = join(root, "Steam", "steamapps"),
  game = join(steam, "common", "Path of Exile 2");
for (const dir of [home, game]) fs.mkdirSync(dir, { recursive: true });
const env = { ...process.env, LOCALAPPDATA: root };
const exe = resolve("release/win-unpacked/PoE2 Savant.exe"),
  resources = join(path.dirname(exe), "resources");
const probe = join(root, "client.mjs"),
  kit = join(root, "kit.cjs");
buildSync({
  entryPoints: ["test/replayClient.ts"],
  platform: "node",
  bundle: true,
  format: "esm",
  outfile: probe,
});
buildSync({
  stdin: {
    contents:
      'export {baseline} from "./src/release";export {route} from "./test/item-samples";export {buildSamples} from "./test/buildSamples";',
    resolveDir: process.cwd(),
  },
  platform: "node",
  bundle: true,
  format: "cjs",
  outfile: kit,
});
const { baseline, route, buildSamples } = require(kit);
const identities = () =>
  Object.fromEntries(
    [
      exe,
      join(resources, "app.asar"),
      join(resources, "app.asar.unpacked/dist/storage-worker.js"),
      probe,
      kit,
      resolve("dist/storage-worker.js"),
      process.execPath,
    ].map((file) => [
      file === resolve("dist/storage-worker.js")
        ? "node-storage-worker.js"
        : path.basename(file),
      digest(fs.readFileSync(file)),
    ]),
  );
const before = identities();
const write = (name, body) => fs.writeFileSync(join(home, name), body);
const read = (name) =>
  JSON.parse(
    fs.readFileSync(join(home, "knowledge-" + name + ".json"), "utf8"),
  );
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
async function desktop(fn) {
  const app = await _electron.launch({
    executablePath: exe,
    args: ["--offline-replay", "--disable-gpu"],
    env,
    timeout: 45000,
  });
  try {
    const view = await app.firstWindow({ timeout: 45000 });
    const next = app.waitForEvent("window", { timeout: 45000 });
    await view
      .getByRole("button", { name: "Workbench" })
      .click({ timeout: 45000 });
    const panel = await next;
    await panel.waitForFunction(() => !!window.savant);
    const bench = () => panel.evaluate(() => window.savant.bench());
    const change = async (cmd) =>
      panel.evaluate(
        async (c) => window.savant.change(await window.savant.bench(), c),
        cmd,
      );
    const wait = async (check) => {
      for (let i = 0; i < 300; i++) {
        const state = await bench();
        if (check(state)) return state;
        await delay(60);
      }
      throw Error("No matching scan or session");
    };
    const scan = async (text) => {
      const token = (await bench()).token;
      await panel.evaluate((value) => window.savant.inspectText(value), text);
      return wait((s) => s.token > token && s.latest?.item.itemText === text);
    };
    const market = (cmd) => panel.evaluate((c) => window.savant.market(c), cmd);
    return await fn({ app, panel, bench, wait, change, market, scan });
  } finally {
    await app.close();
  }
}
const matrix = [];
function review(status, change) {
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
  write("knowledge-approval.json", digest(body));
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
function projection(state) {
  const row = state.advice?.rows.find((r) => r.actionId === "action:dawn");
  const {
    valuation: info,
    rankings,
    simulation,
    stop,
    economics,
    decision,
  } = state.workflow;
  const ranked = rankings.map((o) => o.key);
  return {
    rankings,
    recoveries: state.workflow.recoveries,
    stop,
    economics,
    action: decision.action ?? null,
    amount: info.amount,
    firstRecipe: ranked.length ? JSON.parse(ranked[0])[0] : null,
    scope: state.latest.context.key,
    simulation: simulation?.actionId === "action:dawn" ? simulation : null,
    options: state.advice?.rows.map((r) => [r.actionId ?? r.name, r.cost]),
    ranked,
    targets: state.rollView.goals.targets,
    reason: state.latest.decision.reason,
    confidence: info.confidence,
    decision: state.latest.decision.verdict,
    cost: row?.cost ?? null,
    unit: info.currencyId,
    strategy: state.latest.guide.strategy?.id ?? null,
    fit: state.rollView.fit.matches.length,
    conversion: Object.entries(state.conversions)
      .filter(([id]) =>
        ["dust", "Dawn Dust", "solar", "Solar Flake"].includes(id),
      )
      .map(([id, q]) => [id, q.route, q.amount, q.trusted]),
    savedTarget: state.session?.target?.group ?? null,
    savedRoute: !!state.session?.routePin,
    spent: state.session?.events[0]?.cost ?? null,
    correction: state.session?.events[1]?.cost ?? null,
  };
}
async function compare(name, item, account, expected, setup) {
  let card;
  const actual = await desktop(async (api) => {
    if (setup) await setup(api);
    const token = (await api.bench()).token;
    const opening = api.app.waitForEvent("window", { timeout: 20000 });
    await api.panel.evaluate(() => window.savant.openStudio());
    const page = await opening;
    await page.getByLabel("Item text").fill(item);
    await page.getByRole("button", { name: "Inspect item" }).click();
    const result = await api.wait(
      (s) => s.token > token && s.latest?.item.itemText === item && s.workflow,
    );
    const verdict = page.locator("[data-verdict]");
    await verdict.waitFor();
    const reply = await page.evaluate(() =>
      window.studio.request({ version: 1, op: "read" }),
    );
    assert.equal(reply.state.token, result.token);
    card = reply.state.result;
    assert.equal(await verdict.getAttribute("data-verdict"), card.verdict);
    assert.equal(await verdict.locator("p").textContent(), card.reason);
    return projection(result);
  });
  const head = JSON.parse(
    execFileSync(process.execPath, [probe], {
      env: { ...env, ACCOUNT: account },
      input: item,
      encoding: "utf8",
      maxBuffer: 16777216,
      timeout: 45000,
    }),
  );
  const other = projection(head);
  console.log(
    name,
    actual.decision,
    actual.reason,
    actual.amount,
    actual.action,
  );
  assert.deepEqual(actual, other);
  assert.deepEqual(card, head.card);
  for (const [key, value] of Object.entries(expected))
    assert.deepEqual(
      actual[key],
      value,
      name + " " + key + " " + JSON.stringify(actual[key]),
    );
  if (expected.cost === 4) {
    assert.equal(actual.simulation.cost, 4);
    assert.ok(
      actual.simulation.branches.length > 0 &&
        actual.simulation.branches.every(
          ([result, mass, , rarity]) =>
            result === "Hit" && mass === null && rarity === "Rare",
        ),
    );
  } else {
    assert.equal(actual.simulation, null);
    assert.ok(!actual.options.some(([id]) => id === "action:dawn"));
  }
  const status = read("status");
  matrix.push({
    name,
    expected,
    actual,
    revision: status.revision,
    snapshot: status.snapshot,
    manifest: status.manifest,
    knowledge: digest(JSON.stringify(read("export"))),
  });
  console.log(name, actual.decision, actual.strategy, actual.cost, actual.fit);
}

async function crossPatch(risk = false, clean = false) {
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
  const payload = JSON.stringify(inventory);
  write("knowledge-package.json", payload);
  select(risk ? 5 : 4, {
    patch: "2.0",
    version: "2.0.0",
    format: "catalogue-v1",
    knowledge: digest(payload),
    capabilities: ["inspection", "market", "crafting"],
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
  await desktop(async ({ change, bench, wait }) => {
    const s = await bench();
    if (risk || clean) return;
    assert.equal(s.session.events[0].cost, 7);
    assert.equal(s.session.events[1].cost, 8);
    assert.equal(s.session.events[1].corrects, 1);
    if (!s.session.closed) {
      await change({ op: "stop", reason: "Fixture done" });
      await wait((s) => !s.session || s.session.closed);
    }
  });
  const status = read("status");
  assert.equal(status.patch, "2.0");
  if (process.env.CEILING === "reject") {
    assert.equal(read("export").length, 0);
    console.log("Unsupported ceiling rejected");
    return;
  }
  assert.equal(read("export").length, inventory.length);
  const pairs = [
    ["solar", "moon", 100, 1000],
    ...(clean ? [] : [["coin", "moon", 500, 500]]),
  ];
  const at = Date.now();
  function observe(alt) {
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
      }),
    );
  }
  observe(false);
  async function record({ scan, market }, item, value) {
    await scan(item);
    const { pin } = await market({ op: "pin" });
    await market({
      op: "save",
      entry: {
        kind: "item",
        id: pin.id,
        type: "Sale",
        currency: "moon",
        value: String(value),
        note: "Reviewed synthetic sale",
      },
    });
  }
  const restored = miss + '\n{ Suffix Modifier "Glow" (Tier: 1) }\n+4 to Glow';
  if (clean) {
    await desktop(async (api) => {
      const opening = api.app.waitForEvent("window");
      await api.panel.evaluate(() => window.savant.openStudio());
      const page = await opening;
      const read = async () =>
        (
          await page.evaluate(() =>
            window.studio.request({ version: 1, op: "read" }),
          )
        ).state;
      assert.equal((await read()).unresolved, true);
      await page.getByText("Limits", { exact: true }).click();
      await page.getByLabel("Account in").selectOption("moon");
      await page.getByLabel("Display in").selectOption("solar");
      for (const [name, n] of [
        ["Minimum trade", "20"],
        ["Minimum profit", "30"],
        ["Maximum investment", "150"],
      ])
        await page.getByLabel(name).fill(n);
      await page.getByText("Save limits").click();
      await page.getByRole("alert").waitFor({ state: "hidden" });
      assert.equal((await read()).unresolved, false);
      await record(api, input, 40);
      await record(api, hit, 200);
      await record(api, miss, 10);
      await record(api, restored, 25);
    });
    await desktop(async (api) => {
      const opening = api.app.waitForEvent("window");
      await api.panel.evaluate(() => window.savant.openStudio());
      const page = await opening;
      await page.getByLabel("Item text").fill(input);
      await page.getByRole("button", { name: "Inspect item" }).click();
      await page.locator("[data-verdict]").waitFor();
      const { state: s } = await page.evaluate(() =>
        window.studio.request({ version: 1, op: "read" }),
      );
      assert.equal(s.account, "moon");
      assert.equal(s.display, "solar");
      assert.equal(s.result.verdict, "Craft", s.result.reason);
      assert.equal(s.result.price, "4 Solar Flake");
      assert.equal(
        s.result.plans.find((p) => p.id === s.result.action).cost,
        10,
      );
    });
    console.log("PASS clean currency choice, saved limits and conversion");
    return;
  }
  if (risk) {
    await compare(
      "risk veto",
      input,
      "moon",
      { decision: "Sell", amount: 40 },
      async (api) => {
        await api.market({
          op: "scope",
          scope: {
            league: status.league,
            patch: status.patch,
            unit: "Ex",
            accounting: "moon",
          },
        });
        await record(api, input, 40);
        await record(api, hit, 200);
        await record(api, miss, 10);
        await record(api, restored, 25);
      },
    );
    assert.deepEqual(
      matrix
        .at(-1)
        .actual.economics.map((r) => [r.stats.profit, r.stats.loss, r.reason]),
      [
        [55, 50, "Loss risk"],
        [45, 50, "Loss risk"],
      ],
    );
    return;
  }
  await compare(
    "partial evidence",
    input,
    "moon",
    {
      decision: "Manual Review",
      reason: "Missing outcome value",
      amount: 40,
      unit: "moon",
    },
    async (api) => {
      await api.market({
        op: "scope",
        scope: {
          league: status.league,
          patch: status.patch,
          unit: "Ex",
          accounting: "moon",
        },
      });
      await record(api, input, 40);
      await record(api, hit, 130);
    },
  );

  await compare(
    "missing recovery",
    input,
    "moon",
    { decision: "Manual Review", reason: "Incomplete recovery evidence" },
    (api) => record(api, miss, 10),
  );
  const profitable = {
    conversion: [["Solar Flake", ["solar", "moon"], 10, true]],
    decision: "Craft",
    action: "action:light",
    recoveries: [{ first: "action:light", follow: "action:recover" }],
    amount: 40,
    confidence: "Supported",
    unit: "moon",
  };
  await compare("profitable", input, "moon", profitable, (api) =>
    record(api, restored, 90),
  );
  const result = matrix.at(-1).actual;
  assert.deepEqual(
    result.economics.map((e) => [
      e.id,
      e.stats.end,
      e.stats.profit,
      e.stats.spend,
      e.stats.loss,
    ]),
    [
      ["action:light", 120, 67.5, 12.5, 0],
      ["action:heavy", 100, 40, 20, 25],
    ],
  );
  observe(true);
  await compare("profitable alternate provider", input, "moon", profitable);
  assert.deepEqual(matrix.at(-1).actual, result);
  await compare("sell", restored, "moon", {
    decision: "Sell",
    amount: 90,
    confidence: "Supported",
    unit: "moon",
  });
}
async function run() {
  if (process.env.NO_EX) {
    await crossPatch(false, true);
    assert.deepEqual(before, identities());
    return;
  }
  select(1);
  const manual = {
    reason: "Add a sell-now estimate in Crafting → Item prices.",
    decision: "Manual Review",
    confidence: "Low",
    cost: null,
  };
  await compare("baseline", route.pair, "", {
    ...manual,
    fit: 0,
    firstRecipe: "S-BOOTS-LIFE",
  });
  const first = read("status");
  await desktop(async ({ scan, change, wait, market, panel }) => {
    const old = await scan(route.start);
    await change({ op: "start" });
    await wait((s) => s.session && s.latest);
    await assert.rejects(
      panel.evaluate((s) => window.savant.change(s, { op: "reset" }), old),
    );
    await scan(route.fast);
    await change({
      op: "confirm",
      currency: "Orb of Transmutation",
      quantity: 1,
      cost: 7,
      explicit: true,
    });
    await wait((s) => s.session?.events.length === 1 && s.latest);
    await change({ op: "correct", step: 1, cost: 8 });
    await wait((s) => s.session?.events.length === 2 && s.latest);
    const snap = await scan(route.fast);
    const pin = snap.workflow.rankings[0].key;
    await change({ op: "route", pin });
    await wait((s) => s.session?.routePin);
    await change({
      op: "target",
      target: { group: "IncreasedLife", label: "Life" },
    });
    await wait((s) => s.session?.target);
    await market({ op: "pin" });
    await market({
      op: "save",
      entry: { kind: "rates", raw: "Regal Orb,4,Ex", source: "manual" },
    });
  });
  const stored = join(home, "evidence", first.revision, "knowledge.sqlite");
  assert.ok(fs.existsSync(stored));
  select(2);
  await compare("league only", route.pair, "", {
    ...manual,
    reason:
      "Pinned route unavailable in this context. Review the session before spending.",
    savedRoute: true,
    savedTarget: "IncreasedLife",
    fit: 0,
    spent: 7,
    correction: 8,
    firstRecipe: "S-BOOTS-LIFE",
  });
  select(3);
  await desktop(async () => {});
  const seed = read("status"),
    rows = records(seed);
  rows.push({
    ...rows.find((r) => r.id === "build:plain"),
    id: "build:competition",
    name: "Challenger",
    viability: { state: "ignored" },
  });
  install(seed, rows);
  await desktop(async () => {});
  const next = read("status");
  assert.equal(next.status, "Activated");
  const scope = {
    league: next.league,
    patch: next.patch,
    unit: "Ex",
    accounting: "moon",
  };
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
  const expected = {
    ...manual,
    conversion: [["Dawn Dust", ["dust", "moon"], 2, true]],
    firstRecipe: "mantle",
    unit: "moon",
    savedTarget: "IncreasedLife",
    savedRoute: true,
    strategy: "strategy:one",
    cost: 4,
    spent: 7,
    correction: 8,
    fit: 2,
    targets: [{ group: "IncreasedLife", weight: 5 }],
  };
  await compare("expanded", text, "moon", expected, async ({ market }) => {
    await market({ op: "scope", scope });
  });
  observations(next, true);
  await compare("second provider", text, "moon", expected);
  assert.deepEqual(matrix.at(-2).actual, matrix.at(-1).actual);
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
  await desktop(async () => {});
  const revised = read("status");
  assert.equal(revised.status, "Activated");
  observations(revised, true);
  await compare("priority", text, "moon", {
    ...expected,
    targets: [{ group: "IncreasedLife", weight: 6 }],
    strategy: "strategy:two",
  });
  observations(next, true);
  review(revised, { rollback: next.snapshot });
  await compare("compatible rollback", text, "moon", expected);
  assert.equal(read("status").status, "Rolled back");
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
  await desktop(async () => {});
  const update = read("status");
  assert.equal(update.status, "Activated");
  observations(update, true);
  const retired = {
    ...expected,
    firstRecipe: "R-OPEN-TRANS-AUG-REGAL",
    cost: null,
    strategy: "strategy:two",
    fit: 1,
    targets: [{ group: "IncreasedLife", weight: 1 }],
  };
  await compare("retired", text, "moon", retired);
  review(update, { rollback: first.snapshot });
  await compare("incompatible rollback", text, "moon", retired);
  assert.match(read("status").status, /Quarantined/);
  review(update, { replacement: "0".repeat(64) });
  await compare("failed activation", text, "moon", retired);
  assert.match(read("status").status, /Quarantined/);
  const db = new (require("node:sqlite").DatabaseSync)(stored, {
    readOnly: true,
  });
  try {
    assert.ok(
      db
        .prepare(
          "SELECT count(*) AS n FROM records WHERE kind='currency' AND data->>'rate'=4",
        )
        .get().n > 0,
    );
  } finally {
    db.close();
  }
  await crossPatch();
  if (process.env.CEILING !== "reject") await crossPatch(true);
  const after = identities();
  assert.deepEqual(before, after);
  fs.writeFileSync(
    join(root, "matrix.json"),
    JSON.stringify({ before, after, matrix }, null, 2),
  );
  console.log("PASS", digest(JSON.stringify(matrix)));
}
run().catch((e) => {
  console.error(String(e).slice(0, 1000), e.stack?.slice(-500));
  process.exitCode = 1;
});
