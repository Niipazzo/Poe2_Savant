import "./startupRelease";
import { changePolicy, policyState } from "../packages/framework";
import { studioHost } from "../apps/desktop";
import {
  inspectionCard,
  sessionInfo,
  type ClientState,
} from "../packages/framework";
import { limits } from "./financial";
import { offlineProvider, replayRoot } from "./replay";
import { selection } from "./release";
import { evidenceDirectory } from "./releaseStore";

import {
  inspectEquipment,
  inspectionContext,
  finishInspection,
  evaluationGate,
  sessionCommand,
  saveEvaluation,
  type PricedInspection,
} from "./framework";
import {
  loadKnowledge,
  openStorage,
  pinItem,
  marketBook,
} from "../packages/adapters";
import { askSignals, localAsks } from "./askSignals";
import { detectGame } from "./gameVersion";
import { loadPools } from "./poolStorage";
import { release, type ContextSource } from "./gameContext";
import { reference as bundledPool, selectPool } from "./pools";
import { parseItem } from "./parser";
import type { Equipment } from "./crafting";
import { activeKey, sessionRows, type Session } from "./sessions";
import { savedPrices } from "./exchange";
import { exchangeLeague } from "./prices";
import { marketAvailable } from "./market";
import { app, dialog, Menu, Tray } from "electron";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { openPreferences } from "./preferences";
import { loadCatalogue } from "./definitions";
async function start() {
  const root = process.env.LOCALAPPDATA;
  if (!root) throw new Error("Local application data unavailable");
  const home = join(root, "PoE2Savant");
  // Electron must know the profile before its ready event, including on first launch.
  mkdirSync(home, { recursive: true });
  app.setPath("userData", home);
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }
  await app.whenReady();
  const workerRoot = app.isPackaged
    ? join(process.resourcesPath, "app.asar.unpacked", "dist")
    : import.meta.dirname;
  const storage = await openStorage(
    join(home, "knowledge.sqlite"),
    join(workerRoot, "storage-worker.js"),
  );
  const bootstrap = selection.format
    ? { bases: [], mods: [] }
    : await loadCatalogue(storage);
  const defaults = selection.sequence
    ? [bundledPool]
    : await loadPools(home, storage);
  const replay = replayRoot(root);
  const detect = () => detectGame(replay && join(replay, "Steam"));
  let game = await detect();
  const active = loadKnowledge(home, bootstrap, defaults[0]!, game);
  const pools = [active.pool];
  const evidenceHome = !active.bundledEvidence
    ? evidenceDirectory(home, active.pool.revision)
    : home;
  const evidence =
    evidenceHome === home
      ? storage
      : await openStorage(
          join(evidenceHome, "knowledge.sqlite"),
          join(workerRoot, "storage-worker.js"),
          active.pool.revision,
        );
  const prefs = openPreferences(join(home, "savant.sqlite"));
  const icon = join(app.getAppPath(), "assets", "tray.png");
  let storageClosed = false;
  let quitting = false;
  let queue = Promise.resolve();
  app.on("before-quit", (event) => {
    if (storageClosed) return;
    event.preventDefault();
    if (quitting) return;
    void queue

      .then(() =>
        Promise.all([
          storage.close(),
          ...(evidence === storage ? [] : [evidence.close()]),
        ]),
      )
      .catch(() =>
        dialog.showErrorBox(
          "PoE2 Savant",
          "Could not close local storage cleanly.",
        ),
      )
      .finally(() => {
        storageClosed = true;
        app.quit();
      });
    quitting = true;
  });
  app.on("will-quit", () => {
    prefs.close();
  });
  let priced: PricedInspection | undefined;
  const stored = await storage.get("craft", activeKey);
  let session = stored?.kind === "craft" ? stored.state : null;
  let scan: Equipment | undefined;
  function serial(fn: () => Promise<void>) {
    const task = queue.then(fn);
    queue = task.catch(() => undefined);
    return task;
  }
  async function persist(next: Session) {
    await storage.save(sessionRows(next));
    session = next;
  }
  const sourceContext: ContextSource = {
    detect,
    select(scope) {
      const pool = selectPool(pools, scope);
      return pool
        ? {
            kind: "knowledge",
            id: pool.revision,
            patch: pool.patch,
            league: pool.league ?? scope.league,
          }
        : undefined;
    },
  };

  const createMarket = () =>
    marketBook(
      evidence,
      game,
      active,
      offlineProvider(replay, {
        revision: active.pool.revision,
        manifest: selection.id,
      }),
    );
  let market = createMarket();
  const leagues = marketAvailable(game)
    ? ((await savedPrices(evidence))?.leagues ?? [])
    : [];
  function chooseLeague(selected: string) {
    return selected || (leagues.includes(exchangeLeague) ? exchangeLeague : "");
  }
  function currentMarket() {
    const saved = prefs.marketScope();
    if (selection.sequence)
      return { ...saved, league: release.league, patch: release.patch };
    return {
      ...saved,
      league: chooseLeague(saved.league),
      patch: game?.patch ?? saved.patch,
    };
  }
  function accountingScope() {
    const scope = currentMarket();
    return { ...scope, unit: scope.accounting || "Ex" };
  }
  const evaluations = evaluationGate(inspectionScope().key);
  let ageTimer: ReturnType<typeof setTimeout> | undefined;
  function environment() {
    return { active, game, scope: currentMarket() };
  }
  function inspectionScope() {
    return inspectionContext(environment(), scan);
  }
  let inspectionId = 0;
  let failure: string | null = null;

  function publish() {
    studio.publish();
  }
  function refreshEstimate(newScan = false) {
    clearTimeout(ageTimer);
    const id = evaluations.begin(inspectionScope().key);
    const ticket = inspectionId;
    failure = null;
    priced = undefined;
    publish();
    if (!scan || quitting) return;
    const current = () =>
      ticket === inspectionId &&
      evaluations.accepts(id) &&
      id.key === inspectionScope().key &&
      !quitting;
    const prepared = inspectEquipment(scan, environment());
    const latest = pinItem(scan, prepared.item.pool);

    void market
      .read(accountingScope(), latest)
      .then((data) =>
        serial(async () => {
          if (current() && scan) {
            const now = Date.now(),
              scope = currentMarket();
            const file = join(evidenceHome, "captures.sqlite");
            const rollView = prepared.item.pool;
            const result = finishInspection(
              { ...prepared, scope },
              {
                market: data,
                source: "paste",
                session,
                profiles: prefs.profiles(),
                small: prefs.read().small,
                now,
                scanId: ticket,
                newScan,
                pinnedMatches: false,
              },
              {
                comparison: () => localAsks(file, scan!, scope, now),
                signals: () =>
                  marketAvailable(game) && rollView?.input
                    ? askSignals(file, rollView.input, now)
                    : [],
              },
            );
            if (session && result.session && result.session !== session) {
              if (
                !(await saveEvaluation(
                  session,
                  result.session,
                  current,
                  (next) => storage.save(sessionRows(next)),
                ))
              )
                return;
              session = result.session;
              if (!current()) return;
            }
            priced = result;
            publish();
            const { expiry } = result;
            if (Number.isFinite(expiry))
              ageTimer = setTimeout(
                refreshEstimate,
                Math.max(1, expiry - Date.now()),
              );
          }
        }),
      )
      .catch(() => {
        if (current()) {
          failure = "Local evaluation failed. Scan again before acting.";
          priced = undefined;
          publish();
        }
      });
  }
  function clientState(): ClientState {
    const scope = currentMarket(),
      ctx = inspectionScope(),
      profiles = prefs.profiles();
    const units = [...active.currencies]
      .filter(([, name]) => !active.blocked.has(name))
      .map(([id, name]) => ({
        id,
        label: active.resources.get(id)?.label ?? name,
      }));
    return {
      version: 1,
      scope: ctx.key,
      token: evaluations.current.token,
      error: failure,
      pending: !failure && !priced && scan ? scan.name : null,
      result: priced ? inspectionCard(priced) : null,
      knowledge: {
        version: release.version,
        build: game?.build ?? "Unknown",
        patch: scope.patch,
        league: scope.league,
        revision: active.pool.revision,
        source: active.pool.source,
        checked: active.pool.checked,
        status: active.status,
        blocked: selection.blocked || !!ctx.error,
        detail: active.diagnostic || ctx.error || "",
      },
      profile: profiles.active,
      profiles,
      limits: limits(profiles),
      ...policyState(
        profiles,
        units,
        active.resources.get("Exalted Orb")?.id ?? "",
        scope.accounting,
        scope.display,
      ),
      session: sessionInfo(session),
    };
  }

  function clearInspection() {
    inspectionId++;
    scan = undefined;
    refreshEstimate();
  }
  const studio = studioHost(
    import.meta.dirname,
    icon,
    clientState,
    async (cmd, live) => {
      if (
        quitting ||
        !live() ||
        ("token" in cmd && cmd.token !== evaluations.current.token)
      )
        return {
          ok: false,
          code: "stale",
          message: "This evaluation has changed.",
        };
      if (cmd.op === "check") {
        await recheckBuild();
        publish();
      } else if (cmd.op === "inspect") {
        const parsed = parseItem(cmd.text, active.acquisition);
        if (parsed.status !== "Item") {
          clearInspection();
          failure =
            "Paste a supported English equipment item with its class and rarity.";
          publish();
          return {
            ok: false,
            code: "unsupported",
            message:
              "Paste a supported English equipment item with its class and rarity.",
          };
        }

        const ticket = ++inspectionId;
        await recheckBuild();
        if (!live() || quitting || ticket !== inspectionId)
          return {
            ok: false,
            code: "stale",
            message: "Inspection superseded.",
          };
        scan = parsed;
        refreshEstimate(true);
      } else if (cmd.op === "profile") {
        prefs.savePolicy(
          changePolicy(prefs.profiles(), cmd, clientState().units),
          cmd.account,
          cmd.display,
        );
        refreshEstimate();
        publish();
      } else if (cmd.op === "cancel") {
        clearInspection();
      } else if (cmd.op === "session") {
        await serial(async () => {
          if (
            !live() ||
            cmd.token !== evaluations.current.token ||
            cmd.id !== (session && !session.closed ? session.id : null) ||
            cmd.revision !== (session && !session.closed ? session.revision : 0)
          )
            throw Error("Stale");
          await persist(
            sessionCommand(
              cmd.action === "ignore"
                ? { op: "ignore" }
                : cmd.action === "start"
                  ? { op: "start" }
                  : { op: "stop", reason: "Stopped by player" },
              active,
              session,
              priced,
              evaluations.current.key,
            ),
          );
          refreshEstimate();
        });
      } else if (cmd.op !== "read")
        return { ok: false, code: "invalid", message: "Unavailable command." };
      return { ok: true, state: clientState() };
    },
  );
  let detecting: Promise<void> | undefined;
  function recheckBuild() {
    return (detecting ??= checkBuild().finally(() => {
      detecting = undefined;
    }));
  }
  async function checkBuild() {
    const detected = await sourceContext.detect().catch(() => undefined);
    if (quitting) return;
    if (
      game?.build !== detected?.build ||
      game?.version !== detected?.version ||
      game?.patch !== detected?.patch
    ) {
      game = detected;
      market = createMarket();
      refreshEstimate();
    }
  }
  const buildTimer = setInterval(() => {
    void recheckBuild();
  }, 30000);
  app.on("will-quit", () => clearInterval(buildTimer));

  app.on("window-all-closed", () => {});
  app.on("second-instance", studio.open);
  const tray = new Tray(icon);
  tray.setToolTip("PoE2 Savant");
  tray.on("click", studio.open);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Open Savant", click: studio.open },
      { label: "Quit", click: () => app.quit() },
    ]),
  );
  app.once("will-quit", () => {
    clearTimeout(ageTimer);
    tray.destroy();
  });
  studio.open();
}
start().catch(() => {
  dialog.showErrorBox(
    "PoE2 Savant",
    "Could not open the desktop app. Check your local data folder and use a compatible Savant version.",
  );
  app.exit(1);
});
