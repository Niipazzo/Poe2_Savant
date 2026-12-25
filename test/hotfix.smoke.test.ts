import { it, expect } from "vitest";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { openPreferences } from "../src/preferences";
import { release } from "../src/gameContext";
import { DatabaseSync } from "node:sqlite";
import { openStorage } from "../src/storage";
import { parseItem } from "../src/parser";
import { evidenceJournal, evaluateEvidence } from "../src/evidence";
import { createRuntime } from "../packages/adapters/runtime";
it.runIf(process.platform === "win32")(
  "rechecks the installed client and isolates a changed tag without restarting @smoke",
  async () => {
    const root = await mkdtemp(join(tmpdir(), "hotfix-"));
    const steam = join(root, "Steam", "steamapps"),
      game = join(steam, "common", "Path of Exile 2"),
      home = join(root, "PoE2Savant");
    let runtime: Awaited<ReturnType<typeof createRuntime>> | undefined;
    try {
      await mkdir(join(game, "logs"), { recursive: true });
      await mkdir(home);
      const p = openPreferences(join(home, "savant.sqlite"));
      try {
        p.setMarketScope({
          league: release.league,
          patch: release.patch,
          unit: "Ex",
        });
      } finally {
        p.close();
      }
      await writeFile(join(game, "PathOfExileSteam.exe"), "");
      const updated = new Date(2025, 0, 1, 1, 0, 0).getTime() / 1000;
      const manifest = join(steam, "appmanifest_2694490.acf");
      await writeFile(
        manifest,
        '"appid" "2694490"\n"StateFlags" "4"\n"buildid" "27643583"\n"LastUpdated" "' +
          updated +
          '"',
      );
      const log = join(game, "logs", "Client.txt");
      const marker = (tag: string) =>
        "2025/01/01 01:00:10 100 aabbccdd [INFO Client 123] [HTTP2] User agent: PoE poe2_production/tags/" +
        tag +
        " Windows x64\r\n";
      const path = join(home, "knowledge.sqlite");
      const db = await openStorage(path, resolve("dist/storage-worker.js"));
      try {
        const boots = parseItem(`Item Class: Boots
Rarity: Rare
Quiet Step
Rough Greaves
--------
Item Level: 80
--------
{ Prefix Modifier "Cheetah's" (Tier: 2) }
30% increased Movement Speed`);
        if (boots.status !== "Item") throw Error("fixture");
        await evidenceJournal(db, () => []).save(
          evaluateEvidence(
            boots,
            { patch: "build:27643583", league: release.league },
            [],
          ),
        );
      } finally {
        await db.close();
      }
      const status = () => {
        const saved = new DatabaseSync(path, { readOnly: true });
        try {
          return saved
            .prepare("select status from scans where name='Quiet Step'")
            .get()?.status;
        } finally {
          saved.close();
        }
      };
      runtime = await createRuntime(root, resolve("dist"), root, () => {});
      expect(runtime.read().knowledge.blocked).toBe(true);
      expect(status()).toBe("Pending");
      await writeFile(log, marker(release.version) + "x".repeat(300000) + "\n");
      expect((await runtime.captureContext()).patch).toBe(release.patch);
      expect(runtime.read().knowledge.blocked).toBe(false);
      expect(status()).toBe("Verified");
      const rate = await runtime.dispatch(
        {
          version: 1,
          op: "rates",
          token: runtime.read().token,
          raw: "Divine Orb,200,Exalted Orb",
        },
        () => true,
      );
      expect(rate.ok).toBe(true);
      expect(
        (await runtime.captureContext()).ledger?.manual.length,
      ).toBeGreaterThan(0);
      const token = runtime.read().token;
      await writeFile(log, marker(release.version) + marker("1.0.1"));
      const changed = await runtime.captureContext();
      expect(changed.patch).toBe("1.0.1");
      expect(changed.ledger?.manual).toEqual([]);
      expect(runtime.read().token).not.toBe(token);
      expect(runtime.read().knowledge).toMatchObject({
        blocked: false,
        build: "27643583",
      });
      expect(runtime.read().knowledge.detail).toContain("1.0.1");
      const sample = (value: string) => `Item Class: Boots
Rarity: Rare
Quiet Step
Rough Greaves
--------
Item Level: 80
--------
{ Suffix Modifier "of Convalescence" (Tier: 2) — Life }
${value} Life Regeneration per second`;
      const inspectRoll = async (value: string, source: "paste" | "game") => {
        const reply = await runtime!.dispatch(
          { version: 1, op: "inspect", text: sample(value) },
          () => true,
          source,
        );
        expect(reply.ok).toBe(true);
      };
      const stored = () => {
        const saved = new DatabaseSync(path, { readOnly: true });
        try {
          return saved
            .prepare(
              "select status from scans where name='Quiet Step' order by id",
            )
            .all()
            .map((row) => row.status);
        } finally {
          saved.close();
        }
      };
      await inspectRoll("16(14-20)", "paste");
      expect(stored()).toEqual(["Verified"]);
      await inspectRoll("16(14-20)", "game");
      expect(stored()).toEqual(["Verified", "Verified"]);
      await runtime.close();
      runtime = await createRuntime(root, resolve("dist"), root, () => {});
      expect(stored()).toEqual(["Verified", "Verified"]);
      await inspectRoll("17(15-21)", "game");
      expect(stored()).toEqual(["Verified", "Conflict", "Conflict"]);
      const app = runtime;
      await runtime.dispatch(
        {
          version: 1,
          op: "rates",
          token: runtime.read().token,
          raw: "Greater Orb of Augmentation,2,Exalted Orb",
        },
        () => true,
      );
      const inspect = async (changed: boolean) => {
        const text = [
          "Item Class: Amulets",
          "Rarity: Magic",
          (changed ? "Optimistic " : "") + "Solar Amulet of Tzteosh",
          "--------",
          "Item Level: 82",
          "--------",
          "{ Implicit Modifier }",
          "+15(10-15) to Spirit",
          "--------",
          ...(changed
            ? [
                '{ Prefix Modifier "Optimistic" (Tier: 2) — Life }',
                "5(5-6)% increased maximum Life",
              ]
            : []),
          '{ Suffix Modifier "of Tzteosh" (Tier: 1) — Elemental, Fire, Resistance }',
          "+41(41-45)% to Fire Resistance",
        ].join("\n");
        await app.dispatch(
          { version: 1, op: "inspect", text },
          () => true,
          "game",
        );
        await expect
          .poll(() => app.read().result?.verdict)
          .toBe("Manual Review");
      };
      await inspect(false);
      await app.dispatch(
        {
          version: 1,
          op: "session",
          action: "start",
          token: app.read().token,
          id: null,
          revision: 0,
        },
        () => true,
      );
      await inspect(true);
      const state = app.read(),
        pending = state.session!;
      expect(pending.pending).toBe(true);
      const confirm = (
        currency: string,
        cost: number | null = null,
        estimated = false,
      ) =>
        app.dispatch(
          {
            version: 1,
            op: "step",
            token: state.token,
            id: pending.id,
            revision: pending.revision,
            command: {
              op: "confirm",
              currency,
              quantity: 1,
              explicit: true,
              cost,
              estimated,
            },
          },
          () => true,
        );
      expect((await confirm("invalid")).ok).toBe(false);
      const currency = state.units.find(
        (u) => u.label === "Greater Orb of Augmentation",
      )!.id;
      expect(pending.rates[currency]?.price).toBe(2);
      expect((await confirm(currency, 3, true)).ok).toBe(false);
      expect((await confirm(currency, 2, true)).ok).toBe(true);
      expect(
        app
          .read()
          .session?.modifiers.find((m) => m.text.includes("maximum Life"))
          ?.step,
      ).toBe(1);
      expect((await confirm(currency)).ok).toBe(false);
      expect(app.read().session).toMatchObject({
        pending: false,
        steps: 1,
        events: [
          {
            currency: "Greater Orb of Augmentation",
            quantity: 1,
            cost: 2,
            estimated: true,
          },
        ],
      });
      expect(app.read().knowledge.blocked).toBe(false);
      await writeFile(log, marker(release.version) + marker("1.1.0"));
      expect((await runtime.captureContext()).patch).toBe("build:27643583");
      expect(runtime.read().knowledge.blocked).toBe(true);
    } finally {
      await runtime?.close();
      await rm(root, { recursive: true, force: true, maxRetries: 4 });
    }
  },
);
