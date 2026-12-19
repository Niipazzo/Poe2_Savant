import { buildFit } from "./buildKnowledge";
import { rankNext } from "./nextCraft";
import { guidanceActions } from "./actionPools";
import { release } from "./gameContext";
import { loadKnowledge } from "./knowledgeStore";
import { captureRates } from "./captureRates";
import { captureService } from "./captureService";
import { PriceDisplay } from "./priceDisplay";
import { askSignals, localAsks } from "./askSignals";
import { matchRecipes, library } from "./recipes";
import { techniques } from "./techniques";
import { sourceURLs } from "./coverage";
import { detectGame } from "./gameVersion";
import { evaluateEvidence } from "./evidence";
import { Worker } from "node:worker_threads";
import type { BuilderView } from "./builderView";
declare const __SAVANT_BUILDER__: boolean;
import { loadPools } from "./poolStorage";
import { gameContext, type ContextSource } from "./gameContext";
import { resolvePool, selectPool } from "./pools";
import { assessMarket, chaosConversion } from "./evaluation";
import { limits } from "./financial";

import { parseItem, type Inspection } from "./parser";
import { type Equipment } from "./crafting";
import {
  activeKey,
  apply,
  balance,
  compatible,
  sessionRates as getSessionRates,
  makeSnapshot,
  same,
  sessionRows,
  stage,
  start as startSession,
  type BenchState,
  type Operation,
  type Session,
} from "./sessions";
import { loadPrices, savedPrices } from "./exchange";
import { exchangeLeague } from "./prices";
import { marketBook, pinItem, readScope } from "./market";
import type { Pin } from "./prices";
import { reference } from "./crafting";
import { guide } from "./strategies";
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

import { openStorage } from "./storage";

import { analyse } from "./catalogue";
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
  const bootstrap = await loadCatalogue(storage);
  const lifecycle: { knowledgeChanged?: () => void } = {};
  const defaults = await loadPools(home, storage);
  let active = loadKnowledge(home, bootstrap, defaults[0]!);
  let pools = [active.pool];
  if (typeof __SAVANT_BUILDER__ !== "undefined" && __SAVANT_BUILDER__) {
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
          active = loadKnowledge(home, bootstrap, next);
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

      .then(() => storage.close())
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
  let scanDetails = "";
  let report = "";
  ipcMain.handle("report:copy", async (event, id: unknown) => {
    if (
      event.sender !== overlay.webContents ||
      event.senderFrame !== overlay.webContents.mainFrame ||
      id !== revision ||
      !report
    )
      return false;
    try {
      await clipboard.writeText(report);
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
  let advice: BenchState["advice"];
  let rollView: BenchState["rollView"];
  let nextPlan: BenchState["next"];
  let candidate: BenchState["latest"] = null;
  let rateWarnings: string[] = [];
  let sessionRates: BenchState["costs"] = {},
    indicative: BenchState["costs"] = {};
  let prices: BenchState["costs"] = {};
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
      unavailable: [...active.blocked],
      session,
      latest: candidate,
      next: candidate ? nextPlan : undefined,
      ...(candidate && advice ? { advice } : {}),
      ...(candidate && rollView ? { rollView } : {}),
      ...(game ? { gameVersion: game.version } : {}),
      costs: sessionRates,
      rateWarnings,
      rateScope: currentMarket(),
      indicative,
      contextKey: activeKeyForScan,
      token: revision,
      report,
      stale,
    };
  }
  function publish() {
    if (settings && !settings.isDestroyed())
      settings.webContents.send("bench:state", state());
  }
  let modifierConflict = false;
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
    detect: detectGame,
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
  let game = await sourceContext.detect();
  let market = marketBook(storage, game, active);
  let leagues = (await savedPrices(storage))?.leagues ?? [];
  function chooseLeague(selected: string) {
    return selected || (leagues.includes(exchangeLeague) ? exchangeLeague : "");
  }
  function currentMarket() {
    const saved = prefs.marketScope();
    return {
      ...saved,
      league: chooseLeague(saved.league),
      patch: game?.patch ?? saved.patch,
    };
  }
  const fetchCurrency = loadPrices(storage);
  let revision = 0;
  let activeKeyForScan = gameContext(sourceContext, game, currentMarket()).key;
  let ageTimer: ReturnType<typeof setTimeout> | undefined;
  async function loadSessionRates(token: number) {
    const data = await market.read({ ...currentMarket(), unit: "Ex" }, null);
    if (token !== revision || latest) return;
    updateRates(data);
  }
  function updateRates(data: Awaited<ReturnType<typeof market.read>>) {
    const prices = { ...data.costs };
    const uncertain = new Set(
      data.quotes
        .filter((q) => q.confidence === "Thin" || q.confidence === "Conflict")
        .map((q) => q.name),
    );
    const uncertainDiv =
      uncertain.has("Divine Orb") && data.exchangeSource === "GGG";
    const selected = new Set<string>();
    for (const r of data.rates) {
      if (selected.has(r.name)) continue;
      selected.add(r.name);
      if (
        (r.source === "GGG" && uncertain.has(r.name)) ||
        (uncertainDiv && r.currency === "Div")
      )
        delete prices[r.name];
    }
    stale =
      !!data.feed &&
      (data.feed.failed || Date.now() >= data.feed.staleAt || data.feed.legacy);
    const staleCosts = data.rates
      .filter((r) => Object.hasOwn(prices, r.name))
      .filter(
        (r, i, rows) =>
          rows.findIndex((other) => other.name === r.name) === i &&
          PriceDisplay.isStale(r, data.feed, Date.now()),
      )
      .map((r) => r.name);
    const classified = getSessionRates(prices, data.quotes);

    sessionRates = classified.rates;
    indicative = classified.indicative;
    for (const name of selected)
      if (prices[name] == null && data.costs[name] != null) {
        delete sessionRates[name];
        indicative[name] = data.costs[name];
      }
    rateWarnings = staleCosts;
    return { reliable: prices, staleCosts };
  }
  function refreshEstimate(newScan = false) {
    clearTimeout(ageTimer);
    const token = ++revision;
    const context = inspectionScope();
    const switched = context.key !== activeKeyForScan;
    activeKeyForScan = context.key;
    advice = undefined;
    if (switched) {
      prices = {};
      sessionRates = {};
      indicative = {};
      rateWarnings = [];
      stale = true;
    }
    report = "";
    candidate = null;
    nextPlan = undefined;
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
            if (token === revision && !quitting) publish();
          })
          .catch(() => {});
      return;
    }
    refreshInspection?.();
    void market
      .read({ ...currentMarket(), unit: "Ex" }, latest)
      .then((data) =>
        serial(async () => {
          if (
            token === revision &&
            context.key === inspectionScope().key &&
            !quitting &&
            !overlay.isDestroyed()
          ) {
            const profiles = prefs.profiles();
            const policy = limits(profiles);
            if (!scan) return;
            const currentGuide = guide(
              scan,
              analyse(scan, active.book),
              actionScope(context),
              modifierConflict,
              active.strategy,
            );
            const scope = currentMarket();
            const { reliable, staleCosts } = updateRates(data);
            prices = reliable;
            const current = () =>
              makeSnapshot(
                scan!,
                currentGuide,
                scope,
                policy,
                value,
                data.values["As-is"] ?? null,
                source,
                prices,
                stale,
                staleCosts,
                context,
              );
            const display = PriceDisplay.from(data, prefs.read().small);
            const value = assessMarket(
              data,
              currentGuide,
              policy,
              Date.now(),
              display,
            );
            if (
              session &&
              !session.closed &&
              compatible(session.current, current())
            ) {
              const budget = balance(session);
              if (budget.remaining === null)
                value.decision = {
                  verdict: "Manual Review",
                  reason: "Resolve unknown spending before continuing.",
                };
              else
                value.decision = assessMarket(
                  data,
                  currentGuide,
                  {
                    ...policy,
                    investment: Math.max(
                      0,
                      Math.min(
                        policy.investment - budget.spent,
                        budget.remaining,
                      ),
                    ),
                  },
                  Date.now(),
                ).decision;
            }
            if (
              context.error ||
              modifierConflict ||
              ["Vendor", "Craft"].includes(value.decision.verdict)
            ) {
              value.decision = {
                verdict: "Manual Review",
                reason:
                  context.error ??
                  (modifierConflict
                    ? "Resolve conflicting modifier evidence before acting."
                    : "Crafting outcomes are unverified for this scope."),
              };
            }
            advice =
              !context.error && rollView
                ? techniques(scan, rollView, {
                    costs: prices,
                    quotes: data.quotes,
                    display: display.rates,
                    stale,
                    staleCosts,
                  })
                : undefined;
            if (advice)
              advice.rows = advice.rows.filter((row) =>
                row.inputs.every(
                  (input) =>
                    !active.retired.has(input.id) &&
                    !active.blocked.has(input.name),
                ),
              );
            candidate = current();
            if (
              session &&
              !session.closed &&
              !session.pending &&
              !context.error &&
              session.current.context?.key === context.key &&
              same(session.current, candidate) &&
              compatible(session.current, candidate)
            ) {
              if (!newScan)
                await persist({
                  ...session,
                  current: { ...candidate, at: session.current.at },
                });
            }
            if (token !== revision || quitting) return;
            if (
              session?.pending &&
              !context.error &&
              session.pending.context?.key === context.key &&
              same(session.pending, candidate) &&
              !newScan
            ) {
              await persist({
                ...session,
                pending: { ...candidate, at: session.pending.at },
              });
            }
            if (token !== revision || quitting) return;
            if (newScan && session && !session.closed) {
              const proposed = stage(session, candidate);
              if (proposed !== session) await persist(proposed);
            }
            if (token !== revision || quitting) return;
            const tracking =
              !!session &&
              !session.closed &&
              compatible(session.current, candidate);
            if (
              tracking &&
              session?.pending &&
              compatible(session.current, session.pending)
            )
              value.decision = {
                verdict: "Manual Review",
                reason:
                  "Reconcile the latest change in Workbench before spending.",
              };

            const seen = new Set<string>();
            const observations = data.items
              .filter((r) => !seen.has(r.type) && seen.add(r.type))
              .map((r) => [
                r.type,
                r.original,
                r.currency,
                r.converted,
                new Date(r.at).toISOString(),
              ]);
            report =
              scanDetails +
              "\n" +
              JSON.stringify({
                verdict: value.decision,
                profile: profiles.active,
                limitsEx: policy,
                market: currentMarket(),
                game,
                compatible: data.compatible,
                observations,
                bodyEx: data.costs["Essence of the Body"],
                greaterBodyEx: data.costs["Greater Essence of the Body"],
                divineEx: data.exchange,
                pinnedMatches: pinned?.id === data.pin?.id,
              });
            const budget = tracking && session ? balance(session) : null;
            const sell = data.items.find((r) => r.type === "As-is");
            const checked = data.items.find((r) => r.type === "Checked");
            const conflict =
              sell &&
              checked &&
              checked.at >= sell.at &&
              (checked.converted === null ||
                checked.converted !== sell.converted);
            const comparison = data.compatible
              ? localAsks(
                  join(home, "captures.sqlite"),
                  scan,
                  scope,
                  Date.now(),
                )
              : undefined;
            const chaos =
              sell?.currency === "Chaos"
                ? chaosConversion(data, Date.now())
                : null;
            value.next = {
              routePin: tracking ? (session?.routePin ?? null) : null,
              comparison,
              saleUncertain:
                !!chaos?.reason ||
                (!!sell &&
                  sell.currency === "Div" &&
                  (stale ||
                    staleCosts.includes("Divine Orb") ||
                    !prices["Divine Orb"])),
              scanId: inspectionId,
              trade: policy.trade,
              budget:
                budget?.remaining === null
                  ? null
                  : Math.min(
                      Math.max(0, policy.investment - (budget?.spent ?? 0)),
                      Math.max(0, budget?.remaining ?? policy.investment),
                    ),
              sale:
                data.compatible &&
                sell &&
                sell.at <= Date.now() &&
                Date.now() - sell.at < 3600000
                  ? sell.converted
                  : null,
              signals:
                rollView?.input && !rollView.preview
                  ? askSignals(
                      join(home, "captures.sqlite"),
                      rollView.input,
                      Date.now(),
                    )
                  : [],
              block: modifierConflict
                ? "Conflicting modifier evidence."
                : tracking && session?.pending
                  ? "Reconcile the change in Workbench first."
                  : conflict
                    ? "Recheck conflicting sale estimates."
                    : value.decision.verdict === "Sell" ||
                        value.decision.verdict === "Vendor"
                      ? "Stop · " + value.decision.verdict
                      : "",
            };
            report +=
              "\n" +
              JSON.stringify({
                session: session?.id,
                revision: session?.revision,
                pending: !!session?.pending,
                budget,
              });
            if (tracking && session?.pending)
              candidate = { ...candidate, decision: value.decision };
            if (context.error) delete value.next;
            nextPlan = value.next;
            publish();
            overlay.webContents.send("estimate", {
              ...value,
              display: display.rates,
              advice,
              recipeCount: matchRecipes(rollView, advice).length,
              reportId: token,
              budget,
            });
            const expiry = Math.min(
              value.staleAt ?? Infinity,
              chaos?.expiry ?? Infinity,
              ...[
                comparison?.current,
                ...Object.values(comparison?.added ?? {}),
              ].map((b) => (b ? b.oldest + 86400000 : Infinity)),
              sell && value.next?.sale != null ? sell.at + 3600000 : Infinity,
            );
            if (Number.isFinite(expiry))
              ageTimer = setTimeout(
                refreshEstimate,
                Math.max(1, expiry - Date.now()),
              );
          }
        }),
      )
      .catch(() => {
        if (token === revision && !quitting && !overlay.isDestroyed()) {
          overlay.webContents.send("estimate", {
            estimate: null,
            decision: {
              verdict: "Manual Review",
              reason: "Local evaluation failed. Scan again before acting.",
            },
          });
          candidate = null;
          nextPlan = undefined;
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
      const next = readScope(input.scope);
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
  app.on("second-instance", show);

  const journal = tracker((rows) => storage.observe(rows));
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
  function inspectionScope() {
    const scope = currentMarket();
    const context = gameContext(sourceContext, game, scope, scan ?? {});
    const blocked =
      scan && active.blockedBases.has(scan.category + ":" + scan.base);
    return {
      ...context,
      unavailable: [...active.blocked],
      error: blocked ? "Retired equipment base. Manual Review." : context.error,
    };
  }
  function actionScope(scope: ReturnType<typeof inspectionScope>) {
    if (!rollView || scope.error) return scope;
    return {
      ...scope,
      legalActions: guidanceActions(rollView),
    };
  }
  function prepareInspection(result: Equipment) {
    const summary = analyse(result, active.book);
    const scope = inspectionScope(); // Includes scan identity checks.
    const evidenceReport = evaluateEvidence(
      result,
      scope,
      scope.error ? [] : pools,
    );
    modifierConflict = evidenceReport.checks.some(
      (c) => c.state === "Conflict",
    );
    const preview = !!scope.error;
    const pool = resolvePool(
      preview ? [] : pools,
      result,
      scope,
      modifierConflict,
    );
    rollView = {
      fit: buildFit(active.builds, pool, scope),
      recipes: active.recipes,
      actions: active.actions,
      ...pool,
      unavailable: [...active.blocked],
      preview,
      reason: scope.error ?? pool.reason,
    };
    const item = {
      ...result,
      pool: rollView,
      checks: evidenceReport.checks,
      summary,
      ...(summary.base || result.category === "Boots"
        ? {
            guidance: guide(
              result,
              summary,
              actionScope(scope),
              modifierConflict,
              active.strategy,
            ),
          }
        : {}),
    };
    scanDetails =
      result.itemText +
      "\n\nSavant · " +
      active.pool.revision +
      "\n" +
      JSON.stringify({
        pool: {
          checks: evidenceReport.checks,
          context: pool.context,
          revision: pool.revision,
          preview,
          candidates: pool.rows.length,
          reason: pool.reason,
        },
        base: summary.base,
        slots: summary.open,
        mods: summary.lines.map((l, i) => [
          result.mods[i]?.text,
          l.group,
          l.conflict,
        ]),
        route: item.guidance?.outcome,
        reason: item.guidance?.reason,
        issue: item.guidance?.issue,
      });

    return item;
  }
  let inspectionId = 0;
  lifecycle.knowledgeChanged = () => {
    market = marketBook(storage, game, active);
    if (inspectionScope().key !== activeKeyForScan) refreshEstimate();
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
      market = marketBook(storage, game, active);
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
      const token = revision;
      journal.reset();
      inspecting = false;
      const present = (value: Inspection) => {
        if (
          token !== revision ||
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
        .read({ ...currentMarket(), unit: "Ex" }, null)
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

    if (result.status !== "Item") refreshEstimate();

    const resize = inspecting !== (result.status === "Item");
    inspecting = result.status === "Item";
    if (result.status === "Item") {
      lastSuccess = latest;
      publishLatest();
      let item = prepareInspection(result);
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
        origin === "paste"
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
        source: origin,
        scope: currentMarket(),
      });
    if (continuing) hide();
    else if (!overlay.isVisible() && origin === "game") show();
    else if (resize) arrange();
  }
  const keys = shortcuts(
    overlay,
    (result) => {
      void inspect(result);
    },
    toggle,
    openBench,
  );
  let cue = prefs.captureSound();
  const captures = captureService(
    home,
    workerRoot,
    keys.capture,
    async () => {
      const { league, patch } = currentMarket(),
        at = Date.now();
      const data = await market.read({ league, patch, unit: "Ex" }, null);
      return { league, patch, at, rates: captureRates(data, at) };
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
      if (!latest && session) await loadSessionRates(revision).catch(() => {});
      return state();
    }
    if (!input || typeof input !== "object" || !("op" in input))
      throw Error("Invalid request");
    if (
      input.op === "paste" &&
      "text" in input &&
      typeof input.text === "string"
    ) {
      const parsed = parseItem(input.text);
      if (parsed.status !== "Item") throw Error("Paste English equipment");
      await inspect(parsed, "paste");
      return;
    }
    await serial(async () => {
      if (
        !("token" in input) ||
        input.token !== revision ||
        !("sessionId" in input) ||
        input.sessionId !== (session?.id ?? null) ||
        !("revision" in input) ||
        input.revision !== (session?.revision ?? 0)
      )
        throw Error("Stale workbench");
      const cmd = input as unknown as Operation;
      if (
        cmd.op === "confirm" &&
        [cmd.currency, ...(cmd.additional ?? [])].some((n) =>
          active.blocked.has(n),
        )
      )
        throw Error("Retired currency");
      if (cmd.op === "start") {
        if (!candidate || (session && !session.closed))
          throw Error("Cannot start");
        await persist(startSession(candidate));
      } else {
        if (!session || (session.closed && cmd.op !== "edit"))
          throw Error("No session");
        if (
          ((cmd.op === "target" && cmd.target) ||
            (cmd.op === "route" && cmd.pin !== null)) &&
          (!candidate || !same(session.current, candidate))
        )
          throw Error("Different item");
        if (
          cmd.op === "route" &&
          cmd.pin !== null &&
          (!rollView ||
            !advice ||
            !nextPlan ||
            !rankNext(rollView, advice, nextPlan).options.some(
              (o) => o.key === cmd.pin,
            ))
        )
          throw Error("Unavailable route");
        if (
          cmd.op === "target" &&
          cmd.target &&
          !rollView?.input?.tiers.some((t) => t.group === cmd.target?.group)
        )
          throw Error("Unavailable target");
        if (cmd.op === "review") {
          if (!candidate || session.pending) throw Error("No candidate");
          await persist(stage(session, candidate));
        } else await persist(apply(session, cmd, activeKeyForScan));
      }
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
    Menu.buildFromTemplate(
      trayMenu({ show, hide, settings: openSettings, quit: () => app.quit() }),
    ),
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
