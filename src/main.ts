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
  classifyRates,
  evaluationGate,
  sessionCommand,
  saveEvaluation,
  type PricedInspection,
  type InspectionResult,
} from "./framework";
import { release } from "./gameContext";
import {
  loadKnowledge,
  openStorage,
  pinItem,
  marketBook,
} from "../packages/adapters";
import { captureRates } from "./captureRates";
import { captureService } from "./captureService";
import { askSignals, localAsks } from "./askSignals";
import { library } from "./recipes";
import { sourceURLs } from "./coverage";
import { detectGame } from "./gameVersion";
import { Worker } from "node:worker_threads";
import type { BuilderView } from "./builderView";
declare const __SAVANT_BUILDER__: boolean;
import { loadPools } from "./poolStorage";
import { gameContext, type ContextSource } from "./gameContext";
import { reference as bundledPool, selectPool } from "./pools";

import { parseItem, type Inspection } from "./parser";
import { type Equipment } from "./crafting";
import {
  activeKey,
  compatible,
  sessionRows,
  type BenchState,
  type Operation,
  type Session,
} from "./sessions";
import { loadPrices, savedPrices } from "./exchange";
import { exchangeLeague } from "./prices";
import { marketAvailable, readScope } from "./market";
import type { Pin } from "./prices";
import { reference } from "./crafting";
import { discoveries, tracker } from "./discovery";
import {
  app,
  BrowserWindow,
  dialog,
  clipboard,
  ipcMain,
  Menu,
  screen,
  shell,
  Tray,
} from "electron";
import { priceScan } from "./scanPrice";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { normalize, openPreferences } from "./preferences";
import { overlaySize, position, trayMenu } from "./desktop";

import { loadCatalogue } from "./definitions";
import { shortcuts } from "./windows";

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
  const lifecycle: { knowledgeChanged?: () => void } = {};
  const defaults = selection.sequence
    ? [bundledPool]
    : await loadPools(home, storage);
  const replay = replayRoot(root);
  const detect = () => detectGame(replay && join(replay, "Steam"));
  let game = await detect();
  let active = loadKnowledge(home, bootstrap, defaults[0]!, game);
  let pools = [active.pool];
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
  if (
    !selection.sequence &&
    !selection.blocked &&
    typeof __SAVANT_BUILDER__ !== "undefined" &&
    __SAVANT_BUILDER__
  ) {
    let view: BuilderView = {
      status: "Starting local builder",
      busy: true,
      canUndo: false,
      checked: 0,
      versions: [],
      history: [],
    };
    const builder = new Worker(
      join(
        app.isPackaged ? process.resourcesPath : app.getAppPath(),
        "developer",
        "builder.cjs",
      ),
      { workerData: { home, defaults } },
    );
    builder.on(
      "message",
      (message: { pools: typeof pools; view: BuilderView }) => {
        view = message.view;
        if (active.locked) {
          view = {
            ...view,
            busy: false,
            unavailable: true,
            canUndo: false,
            status: active.status,
          };
          return;
        }
        const next = selectPool(message.pools, release);
        if (!next) return;
        try {
          active = loadKnowledge(home, bootstrap, next, game);
          pools = [active.pool];
        } catch {
          view = { ...view, status: "Quarantined incompatible knowledge" };
          return;
        }
        lifecycle.knowledgeChanged?.();
      },
    );
    builder.on("error", () => {
      view = {
        ...view,
        busy: false,
        canUndo: false,
        unavailable: true,
        status: "Builder unavailable. Saved references retained.",
      };
    });
    app.on("will-quit", () => {
      void builder.terminate();
    });
    ipcMain.handle("knowledge", (event, command: unknown) => {
      if (
        !settings ||
        event.sender !== settings.webContents ||
        event.senderFrame !== settings.webContents.mainFrame
      )
        throw Error("Invalid settings request");
      if (command === "check" || command === "undo") {
        if (
          !view.unavailable &&
          !view.busy &&
          (command === "check" || view.canUndo)
        ) {
          view = { ...view, busy: true };
          builder.postMessage(command);
        }
      }
      return view;
    });
  }
  const prefs = openPreferences(join(home, "savant.sqlite"));
  const icon = join(app.getAppPath(), "assets", "tray.png");
  ipcMain.on("release:read", (event) => {
    event.returnValue = selection;
  });
  const webPreferences = {
    preload: join(import.meta.dirname, "preload.cjs"),
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
  };
  const overlay = new BrowserWindow({
    ...overlaySize(prefs.read().size),
    icon,
    frame: false,
    transparent: true,
    show: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    focusable: false,
    webPreferences,
  });
  let settings: BrowserWindow | undefined;
  let storageClosed = false;
  let quitting = false;
  function restrict(win: BrowserWindow) {
    win.setMenu(null);
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (
        (win === settings &&
          (sourceURLs.has(url) || library.some((r) => r.source === url))) ||
        (win === overlay &&
          [reference.currency, reference.modifiers, reference.data].some(
            (source) => source === url,
          ))
      ) {
        void shell
          .openExternal(url)
          .catch(() => clipboard.writeText(url).catch(() => undefined));
      }
      return { action: "deny" };
    });
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    win.on("close", (e) => {
      if (!quitting) {
        e.preventDefault();
        win.hide();
      }
    });
  }
  restrict(overlay);
  let expanded = false;
  let inspecting = false;
  function setExpanded(open: boolean) {
    expanded = open;
    overlay.webContents.send("overlay:expanded", open);
  }
  overlay.on("hide", () => {
    if (!quitting) setExpanded(false);
  });
  ipcMain.on("overlay:expand", (event) => {
    if (
      event.sender !== overlay.webContents ||
      !overlay.isVisible() ||
      !inspecting
    )
      return;
    setExpanded(!expanded);
    arrange();
  });
  const arrange = () => {
    const value = prefs.read();
    const size = overlaySize(value.size);
    if (inspecting) {
      const area = screen.getPrimaryDisplay().workArea;
      size.width = Math.min(
        expanded ? size.width * 2 : size.width + 66,
        area.width,
      );
      size.height = Math.min(
        Math.round(size.height * (expanded ? 3.65 : 1.75)),
        Math.max(area.height - 48, Math.min(area.height, 440)),
      );
    }
    overlay.setBounds({
      ...size,
      ...position(screen.getPrimaryDisplay().workArea, size, value.corner),
    });
  };
  const show = () => {
    arrange();
    overlay.showInactive();
  };
  const hide = () => overlay.hide();
  const toggle = () => {
    if (!quitting && !overlay.isDestroyed()) {
      if (overlay.isVisible()) hide();
      else show();
    }
  };
  const page = join(import.meta.dirname, "index.html");
  let pendingPage = "settings";
  const openSettings = (workbench = false, currency = false) => {
    pendingPage = currency
      ? "currencies"
      : workbench
        ? "workbench"
        : "settings";
    const area = screen.getDisplayMatching(overlay.getBounds()).workArea;
    const width = Math.min(1280, area.width - 40),
      height = Math.min(880, area.height - 70);
    if (!settings) {
      const win = new BrowserWindow({
        width,
        height,
        minWidth: Math.min(width, 680),
        minHeight: Math.min(height, 520),
        useContentSize: true,
        icon,
        title: "Savant · Crafting Workbench",
        autoHideMenuBar: true,
        resizable: true,
        show: false,
        backgroundColor: "#131719",
        webPreferences,
      });

      settings = win;
      restrict(win);
      win.on("closed", () => {
        settings = undefined;
      });
      const load = async () => {
        for (let attempt = 0; attempt < 2; attempt++) {
          if (win.isDestroyed() || quitting) return;
          const requested = pendingPage;
          try {
            await win.loadFile(page, { hash: requested });
            if (win.isDestroyed() || quitting) return;
            win.show();
            win.focus();
            if (requested !== pendingPage && pendingPage !== "settings")
              win.webContents.send("bench:open", pendingPage === "currencies");
            return;
          } catch (error) {
            if (win.isDestroyed() || quitting) return;
            if (!attempt) {
              await new Promise((resolve) => setTimeout(resolve, 150));
              continue;
            }
            win.destroy();
            show();
            dialog.showErrorBox(
              "PoE2 Savant",
              "Could not open " + pendingPage + ".\n" + String(error),
            );
          }
        }
      };
      void load();
      return;
    }
    if (settings.webContents.isLoadingMainFrame()) return;
    if (workbench) settings.webContents.send("bench:open", currency);
    if (settings.isMinimized()) settings.restore();
    settings.show();
    settings.focus();
  };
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
  let prepared: InspectionResult | undefined;
  let priced: PricedInspection | undefined;
  ipcMain.handle("report:copy", async (event, id: unknown) => {
    if (
      event.sender !== overlay.webContents ||
      event.senderFrame !== overlay.webContents.mainFrame ||
      id !== evaluations.current.token ||
      !priced?.report
    )
      return false;
    try {
      await clipboard.writeText(priced.report);
      return true;
    } catch {
      return false;
    }
  });
  const stored = await storage.get("craft", activeKey);
  let session = stored?.kind === "craft" ? stored.state : null;
  let scan: Equipment | undefined;
  let tradeScan: import("./scanPrice").TradeScan | undefined;
  let source: "game" | "paste" = "game";
  let conversions: NonNullable<BenchState["conversions"]> = {};
  let rateWarnings: string[] = [];
  let sessionRates: BenchState["costs"] = {},
    indicative: BenchState["costs"] = {};

  let stale = false;

  function serial(fn: () => Promise<void>) {
    const task = queue.then(fn);
    queue = task.catch(() => undefined);
    return task;
  }
  async function persist(next: Session) {
    await storage.save(sessionRows(next));
    session = next;
  }
  function state(): BenchState {
    return {
      recipes: active.recipes,
      resources: [...new Set(active.resources.values())].filter(
        (r) => !active.retired.has(r.id),
      ),
      unavailable: [...active.blocked],
      session,
      latest: priced?.candidate ?? null,
      next: priced?.value.next,
      ...(priced?.advice ? { advice: priced.advice } : {}),
      ...(priced ? { rollView: priced.view, workflow: priced.workflow } : {}),
      ...(game ? { gameVersion: game.version } : {}),
      costs: sessionRates,
      conversions,
      rateWarnings,
      rateScope: currentMarket(),
      indicative,
      contextKey: evaluations.current.key,
      token: evaluations.current.token,
      report: priced?.report ?? "",
      stale,
    };
  }
  function publish() {
    studio?.publish();
    if (settings && !settings.isDestroyed())
      settings.webContents.send("bench:state", state());
  }

  let refreshInspection: (() => void) | undefined;

  let latest: Pin | null = null;
  let pinned: Pin | null = null;
  let lastSuccess: Pin | null = null;
  function publishLatest() {
    if (settings && !settings.isDestroyed())
      settings.webContents.send(
        "scan:latest",
        lastSuccess ? { id: lastSuccess.id, name: lastSuccess.name } : null,
      );
  }
  const aliases = new Map<string, string>();
  try {
    const local: unknown = JSON.parse(
      readFileSync(join(home, "exchange-names.v1.json"), "utf8"),
    );
    if (
      local &&
      typeof local === "object" &&
      "names" in local &&
      local.names &&
      typeof local.names === "object"
    ) {
      for (const [id, label] of Object.entries(local.names))
        if (
          id.startsWith("Metadata/Items/") &&
          typeof label === "string" &&
          label.length <= 256
        )
          aliases.set(id, label);
    }
  } catch {
    /* Optional personal aliases. The built-in catalogue remains available. */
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
  let leagues = marketAvailable(game)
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
  const fetchCurrency = loadPrices(evidence);
  const evaluations = evaluationGate(inspectionScope().key);
  let ageTimer: ReturnType<typeof setTimeout> | undefined;
  async function loadSessionRates(token: number) {
    const data = await market.read(accountingScope(), null);
    if (token !== evaluations.current.token || latest) return;
    useRates(classifyRates(data, active, Date.now()));
  }
  function useRates(r: ReturnType<typeof classifyRates>) {
    conversions = r.conversions;
    sessionRates = r.sessionRates;
    indicative = r.indicative;
    rateWarnings = r.staleCosts;
    stale = r.stale;
  }
  function refreshEstimate(newScan = false) {
    clearTimeout(ageTimer);
    const context = inspectionScope();
    const switched = context.key !== evaluations.current.key;
    const ticket = inspectionId;
    const id = evaluations.begin(context.key);
    const { token } = id;

    failure = null;
    priced = undefined;
    const current = () =>
      ticket === inspectionId &&
      evaluations.accepts(id) &&
      context.key === inspectionScope().key &&
      !quitting &&
      !overlay.isDestroyed();

    if (switched || latest) {
      conversions = {};
      sessionRates = {};
      indicative = {};
      rateWarnings = [];
      stale = true;
    }

    if (quitting || overlay.isDestroyed()) return;
    overlay.webContents.send("estimate", null);
    if (switched && tradeScan) {
      const ctx = gameContext(sourceContext, game, currentMarket());
      overlay.webContents.send("inspection", {
        ...tradeScan,
        review:
          ctx.error ?? "Game context changed. Rescan to refresh the price.",
      });
    }
    // Publish the new token before a slow market read can leave session controls stale.
    if (latest) publish();
    if (!latest) {
      sessionRates = {};
      indicative = {};
      publish();
      if (session)
        void loadSessionRates(token)
          .then(() => {
            if (evaluations.accepts(id) && !quitting) publish();
          })
          .catch(() => {});
      return;
    }
    refreshInspection?.();
    void market
      .read(accountingScope(), latest)
      .then((data) =>
        serial(async () => {
          if (current() && scan && prepared) {
            const now = Date.now(),
              scope = currentMarket();
            const file = join(evidenceHome, "captures.sqlite");
            const rollView = prepared.item.pool;
            const result = finishInspection(
              { ...prepared, scope },
              {
                market: data,
                source,
                session,
                profiles: prefs.profiles(),
                small: prefs.read().small,
                now,
                scanId: ticket,
                newScan,
                pinnedMatches: pinned?.id === data.pin?.id,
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
            useRates(result.rates);

            publish();
            const { expiry } = result;
            overlay.webContents.send("estimate", {
              ...result.value,
              display: result.display,
              advice: result.advice,
              recipeCount: result.matches.length,
              reportId: token,
              budget: result.budget,
            });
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
          overlay.webContents.send("estimate", {
            estimate: null,
            decision: {
              verdict: "Manual Review",
              reason: "Local evaluation failed. Scan again before acting.",
            },
          });
          failure = "Local evaluation failed. Scan again before acting.";
          priced = undefined;
          publish();
        }
      });
  }
  ipcMain.handle("financial", (event, input: unknown) => {
    if (
      !settings ||
      settings.isDestroyed() ||
      event.sender !== settings.webContents ||
      event.senderFrame !== settings.webContents.mainFrame
    )
      throw Error("Invalid settings request");
    if (input === undefined) return prefs.profiles();
    const saved = prefs.saveProfiles(input);
    refreshEstimate();
    return saved;
  });
  ipcMain.handle("market", async (event, input: unknown) => {
    if (
      !settings ||
      settings.isDestroyed() ||
      event.sender !== settings.webContents ||
      event.senderFrame !== settings.webContents.mainFrame ||
      !input ||
      typeof input !== "object" ||
      !("op" in input)
    )
      throw Error("Invalid market request");
    if (input.op === "exchange") {
      if (replay || !marketAvailable(game))
        return market.read(currentMarket(), pinned);
      const feed = await fetchCurrency();
      if (quitting) throw Error("Closing");
      if (!feed.failed && (feed.prices.length || feed.leagues?.length)) {
        const selected = currentMarket();
        leagues = feed.leagues ?? [];
        prefs.setMarketScope({
          ...selected,
          league: chooseLeague(selected.league),
          patch: prefs.marketScope().patch,
        });
        refreshEstimate();
      }
      return market.read(currentMarket(), pinned);
    }
    if (input.op === "pin") {
      pinned = lastSuccess;
      publishLatest();
    } else if (input.op === "scope" && "scope" in input) {
      const next = readScope(input.scope, active.currencies);
      for (const id of [next.accounting, next.display])
        if (id && !active.currencies.has(id))
          throw Error("Choose a registered currency");
      if (
        next.league !== currentMarket().league &&
        !leagues.includes(next.league)
      )
        throw Error("Choose a saved exchange league");
      prefs.setMarketScope({
        ...next,
        patch: game ? prefs.marketScope().patch : next.patch,
      });
    } else if (input.op === "save" && "entry" in input) {
      const entry = input.entry;
      if (
        entry &&
        typeof entry === "object" &&
        "kind" in entry &&
        entry.kind === "item" &&
        lastSuccess &&
        pinned?.id !== lastSuccess.id &&
        (!("confirmAgainst" in entry) ||
          entry.confirmAgainst !== lastSuccess.id)
      )
        throw Error("Latest scan changed. Check pinned item.");
      await market.save(currentMarket(), pinned, entry);
    } else throw Error("Unknown request");
    if (input.op !== "pin") refreshEstimate();
    return market.read(currentMarket(), pinned);
  });
  ipcMain.handle("preferences:read", () => prefs.read());
  ipcMain.handle("preferences:save", (event, input: unknown) => {
    if (
      !settings ||
      event.sender !== settings.webContents ||
      event.senderFrame !== settings.webContents.mainFrame
    )
      return false;
    const previous = prefs.read().small;
    const value = normalize(input);
    try {
      prefs.save(value);
    } catch {
      dialog.showErrorBox(
        "PoE2 Savant",
        "Could not save your preferences. Check local storage and try again.",
      );
      return false;
    }
    arrange();
    overlay.webContents.send("preferences:changed", value);
    if (previous !== value.small) refreshEstimate();
    return true;
  });
  ipcMain.on("error:copy", (event, text: unknown) => {
    if (
      typeof text !== "string" ||
      text.length > 512 ||
      event.senderFrame !== event.sender.mainFrame
    )
      return;
    if (
      ![overlay, settings].some(
        (win) => win && !win.isDestroyed() && win.webContents === event.sender,
      )
    )
      return;
    clipboard.writeText(text).catch(() => {
      // Diagnostic copies are silent, including when another app holds the clipboard.
    });
  });
  ipcMain.on("overlay:hide", hide);
  ipcMain.on("overlay:show", show);
  ipcMain.on("settings:open", () => openSettings());
  function openBench(currency: boolean) {
    hide();
    openSettings(true, currency);
  }
  ipcMain.on("bench:show", (_, currency: unknown) =>
    openBench(currency === true),
  );
  screen.on("display-metrics-changed", arrange);
  screen.on("display-removed", arrange);
  app.on("second-instance", (_event, args) =>
    args.includes("--studio") ? studio.open() : show(),
  );

  const journal = tracker((rows) => evidence.observe(rows));
  ipcMain.handle("inspection:distinct", (event, id: unknown) => {
    if (
      quitting ||
      overlay.isDestroyed() ||
      event.sender !== overlay.webContents ||
      event.senderFrame !== overlay.webContents.mainFrame
    )
      return false;
    return journal.confirm(id);
  });
  app.on("before-quit", journal.reset);
  function environment() {
    return { active, game, scope: currentMarket() };
  }
  function inspectionScope() {
    return inspectionContext(environment(), scan);
  }
  function prepareInspection(result: Equipment) {
    prepared = inspectEquipment(result, environment());

    return prepared.item;
  }
  let inspectionId = 0;
  let failure: string | null = null;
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
      pending: !failure && !priced && latest && scan ? scan.name : null,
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
    latest = null;
    scan = undefined;
    prepared = undefined;
    refreshInspection = undefined;
    inspecting = false;
    tradeScan = undefined;
    journal.reset();
    overlay.webContents.send("inspection", null);
    refreshEstimate();
    arrange();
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
      } else if (cmd.op === "open")
        openSettings(cmd.page !== "settings", cmd.page === "currencies");
      else if (cmd.op === "inspect") {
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
        await inspect(parsed, "paste");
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
              cmd.action === "start"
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
  ipcMain.on("studio:open", (e) => {
    if (
      [overlay, settings].some(
        (w) =>
          w &&
          !w.isDestroyed() &&
          e.sender === w.webContents &&
          e.senderFrame === w.webContents.mainFrame,
      )
    )
      studio.open();
  });
  if (process.argv.includes("--studio")) studio.open();
  lifecycle.knowledgeChanged = () => {
    market = createMarket();
    if (inspectionScope().key !== evaluations.current.key) refreshEstimate();
  };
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
  async function inspect(
    result: Inspection,
    origin: "game" | "paste" = "game",
  ) {
    if (quitting || overlay.isDestroyed()) return;

    const ticket = ++inspectionId;
    if (result.status === "Reading") return;
    if (result.status === "Item" || result.status === "Trade") {
      await recheckBuild();
      if (ticket !== inspectionId || quitting || overlay.isDestroyed()) return;
    }
    if (result.status === "Trade") {
      tradeScan = result;
      const token = evaluations.current.token;
      journal.reset();
      inspecting = false;
      const present = (value: Inspection) => {
        if (
          token !== evaluations.current.token ||
          ticket !== inspectionId ||
          quitting ||
          overlay.isDestroyed()
        )
          return;
        overlay.webContents.send("inspection", value);
        if (!overlay.isVisible() && origin === "game") show();
        else arrange();
      };
      const tradeContext = gameContext(sourceContext, game, currentMarket());
      if (tradeContext.error) {
        present({ ...result, review: tradeContext.error });
        return;
      }
      void market
        .read(accountingScope(), null)
        .then((data) =>
          present(
            priceScan(result, data, aliases, Date.now(), prefs.read().small) ??
              result,
          ),
        )
        .catch(() => present({ status: "Failed" }));
      return;
    }
    tradeScan = undefined;
    refreshInspection = undefined;
    source = origin;
    journal.reset();
    // Keep the current view intact until the next result or error is ready.
    latest = result.status === "Item" ? pinItem(result) : null;
    scan = result.status === "Item" ? result : undefined;
    prepared = undefined;

    if (result.status !== "Item") refreshEstimate();

    const resize = inspecting !== (result.status === "Item");
    inspecting = result.status === "Item";
    if (result.status === "Item") {
      let item = prepareInspection(result);
      latest = pinItem(result, item.pool);
      lastSuccess = latest;
      publishLatest();
      let scope = inspectionScope();
      let lastNotice: import("./discovery").Notice | undefined;
      refreshInspection = () => {
        const next = inspectionScope();
        if (scope.key === next.key) return;
        scope = next;
        item = prepareInspection(result);
        if (inspecting)
          overlay.webContents.send("inspection", {
            ...item,
            notice: lastNotice,
          });
      };
      refreshEstimate(true);
      const rows =
        origin === "paste" || !marketAvailable(game)
          ? []
          : discoveries(result, item.summary, Date.now(), item.checks);
      if (rows.length) {
        const id = journal.start(rows, (notice) => {
          lastNotice = notice;
          if (!quitting && !overlay.isDestroyed())
            overlay.webContents.send("inspection", { ...item, notice });
        });
        overlay.webContents.send("inspection", {
          ...item,
          notice: { id, state: "saving", stats: [], canConfirm: false },
        });
      } else overlay.webContents.send("inspection", item);
    } else overlay.webContents.send("inspection", result);
    const continuing =
      result.status === "Item" &&
      session &&
      !session.closed &&
      settings?.isVisible() &&
      !settings.isMinimized() &&
      compatible(session.current, {
        item: result,
        context: inspectionScope(),
        source: origin,
        scope: currentMarket(),
      });
    if (continuing) hide();
    else if (!overlay.isVisible() && origin === "game") show();
    else if (resize) arrange();
  }
  const keys = replay
    ? {
        bind: () => true,
        capture: () => false,
        active: () => "Offline replay",
        toggleAvailable: false,
        close: () => undefined,
      }
    : shortcuts(
        overlay,
        (result) => {
          void inspect(result);
        },
        toggle,
        openBench,
        () => active.acquisition,
      );
  let cue = prefs.captureSound();
  const captures = captureService(
    evidenceHome,
    workerRoot,
    keys.capture,
    async () => {
      if (!marketAvailable(game)) throw Error("Unverified release");
      const scope = accountingScope();
      const { league, patch } = scope,
        at = Date.now();
      const data = await market.read(scope, null);
      return {
        league,
        patch,
        at,
        ...(data.ledger ? { ledger: data.ledger } : {}),
        rates: captureRates(data, at),
      };
    },
    () => {
      if (settings && !settings.isDestroyed())
        settings.webContents.send("captures:update");
    },
    () => {
      if (!overlay.isDestroyed()) overlay.webContents.send("capture:cue", cue);
    },
  );
  ipcMain.handle("capture:sound", (event, input: unknown) => {
    if (
      !settings ||
      settings.isDestroyed() ||
      event.sender !== settings.webContents ||
      event.senderFrame !== settings.webContents.mainFrame
    )
      throw Error("Invalid window");
    if (input !== undefined) cue = prefs.captureSound(input);
    return cue;
  });
  app.on("before-quit", captures.stop);
  ipcMain.handle("captures", (event, command: unknown) => {
    if (
      !settings ||
      settings.isDestroyed() ||
      event.sender !== settings.webContents ||
      event.senderFrame !== settings.webContents.mainFrame
    )
      throw Error("Invalid window");
    return captures.request(command);
  });
  ipcMain.handle("bench", async (event, input: unknown) => {
    if (
      !settings ||
      event.sender !== settings.webContents ||
      event.senderFrame !== settings.webContents.mainFrame
    )
      throw Error("Invalid workbench");
    if (input === undefined) {
      if (!latest && session)
        await loadSessionRates(evaluations.current.token).catch(() => {});
      return state();
    }
    if (!input || typeof input !== "object" || !("op" in input))
      throw Error("Invalid request");
    if (
      input.op === "paste" &&
      "text" in input &&
      typeof input.text === "string"
    ) {
      const parsed = parseItem(input.text, active.acquisition);
      if (parsed.status !== "Item") throw Error("Paste English equipment");
      await inspect(parsed, "paste");
      return;
    }
    await serial(async () => {
      if (
        !("token" in input) ||
        input.token !== evaluations.current.token ||
        !("sessionId" in input) ||
        input.sessionId !== (session?.id ?? null) ||
        !("revision" in input) ||
        input.revision !== (session?.revision ?? 0)
      )
        throw Error("Stale workbench");
      const cmd = input as unknown as Operation;
      await persist(
        sessionCommand(cmd, active, session, priced, evaluations.current.key),
      );
      refreshEstimate();
    });
  });
  app.on("before-quit", keys.close);
  let conflict = false;
  ipcMain.handle("currency:pins", (event, name: unknown, category: unknown) => {
    if (
      !settings ||
      event.sender !== settings.webContents ||
      event.senderFrame !== settings.webContents.mainFrame
    )
      throw Error("Invalid workbench");
    return prefs.pins(name, category);
  });
  ipcMain.handle("shortcut", (event, input: unknown) => {
    if (input !== undefined) {
      if (
        !settings ||
        event.sender !== settings.webContents ||
        event.senderFrame !== settings.webContents.mainFrame ||
        typeof input !== "string" ||
        !["", "E", "Q", "2", "Ctrl+C"].includes(input)
      )
        throw new Error("Invalid shortcut");
      conflict = !keys.bind(input, () => prefs.setShortcut(input));
      if (!conflict) {
        journal.reset();
        inspectionId++;
        inspecting = false;
        setExpanded(false);
        arrange();
        overlay.webContents.send("shortcut:update", keys.active());
      }
    }
    return {
      letter: keys.active(),
      conflict,
      toggleAvailable: keys.toggleAvailable,
    };
  });
  conflict = !keys.bind(prefs.shortcut(), () => undefined);
  await overlay.loadFile(page);
  const tray = new Tray(icon);
  tray.setToolTip("PoE2 Savant");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Open Savant", click: studio.open },
      ...trayMenu({
        show,
        hide,
        settings: openSettings,
        quit: () => app.quit(),
      }),
    ]),
  );
  tray.on("click", toggle);
  app.on("will-quit", () => tray.destroy());
  show();
}
start().catch(() => {
  dialog.showErrorBox(
    "PoE2 Savant",
    "Could not open the desktop app. Check your local data folder and use a compatible Savant version.",
  );
  app.exit(1);
});
