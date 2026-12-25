import { validatedSnapshot, type Snapshot } from "./capabilities";
import { changePolicy, policyState } from "../framework";
import { inspectionCard, sessionInfo, type ClientState } from "../framework";
import { limits } from "../../src/financial";
import { offlineProvider } from "../../src/replay";
import { selection } from "../../src/release";
import { evidenceDirectory } from "../../src/releaseStore";

import {
  inspectEquipment,
  inspectionContext,
  finishInspection,
  evaluationGate,
  sessionCommand,
  saveEvaluation,
  type PricedInspection,
} from "../../src/framework";
import { approveReview, reviewInfo } from "../../src/knowledgeStore";
import { openStorage } from "../../src/storage";
import { marketBook, pinItem } from "../../src/market";
import { askSignals, localAsks } from "../../src/askSignals";
import { compatibility } from "../../src/release";
import { detectGame } from "../../src/gameVersion";
import { loadPools } from "../../src/poolStorage";
import { release, type ContextSource } from "../../src/gameContext";
import { reference as bundledPool, selectPool } from "../../src/pools";
import { parseItem } from "../../src/parser";
import type { Equipment } from "../../src/crafting";
import {
  activeKey,
  compatible,
  sessionRows,
  echoName,
  revealSide,
  paymentRates,
  type StepRates,
  type Session,
} from "../../src/sessions";
import {
  groupUnits,
  exchangeUnits,
  tradePrice,
  defaultScanUnits,
  scanPrice,
} from "../../src/quickScan";

import type { TradeScan } from "../../src/scanPrice";
import { currencyService, combinedTotal } from "../../src/currencyService";
import { feedStatus, loadPrices, savedPrices } from "../../src/exchange";
import { exchangeLeague } from "../../src/prices";
import {
  scanScope,
  journalReport,
  reconcileScans,
} from "../../src/equipmentInspection";
import { decode, record, evidenceJournal } from "../../src/evidence";
import { openCaptures } from "../../src/captureStore";
import { captureProjection, completedReceipts } from "./records";
import { type CaptureView } from "../../src/capture";
import { captureRates } from "../../src/captureRates";
import { exchangeAvailable, marketAvailable } from "../../src/market";
import { legacyUnits, historicalAccount } from "../../src/currencyDefaults";
import { randomInt } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { z } from "zod";
function personalAliases(home: string) {
  const path = join(home, "exchange-names.v1.json");
  try {
    if (statSync(path).size > 2_000_000) return new Map<string, string>();
    const data = z
      .object({
        version: z.literal(1),
        names: z.record(z.string(), z.string().trim().min(1).max(256)),
      })
      .parse(JSON.parse(readFileSync(path, "utf8")));
    return new Map(Object.entries(data.names));
  } catch {
    return new Map<string, string>();
  }
}
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { openPreferences } from "../../src/preferences";
import { loadCatalogue } from "../../src/definitions";
import type { Request, Reply } from "../framework";
import { permits, scopedKnowledge, evidenceStore } from "./releaseScope";
import { blockRelease } from "../../src/release";
import { projectMarket, type BuildSelection } from "../../src/decisions";
import { type ValuationPolicy } from "./capabilities";
export async function createRuntime(
  root: string,
  workerRoot: string,
  replay: string | undefined,
  push: (s: ClientState) => void,
) {
  const home = join(root, "PoE2Savant");
  mkdirSync(home, { recursive: true });
  const aliases = personalAliases(home);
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

  const detect = () => detectGame(replay && join(replay, "Steam"));
  let game = await detect();
  let active = scopedKnowledge(home, bootstrap, defaults[0]!, game);
  const pools = [active.pool];
  let evidenceHome = !active.bundledEvidence
    ? evidenceDirectory(home, active.pool.revision)
    : home;
  let evidence =
    evidenceHome === home
      ? storage
      : await evidenceStore(evidenceHome, workerRoot, active.pool.revision);
  const prefs = openPreferences(join(home, "savant.sqlite"));
  let quitting = false;
  let queue = Promise.resolve();
  let priced: PricedInspection | undefined;
  let capture: ClientState["capture"];
  function acceptCaptures(result: CaptureView) {
    capture = captureProjection(result);
  }
  let historyOffset = 0;
  const completed = (offset: number) =>
    completedReceipts(storage, evidence, offset);
  let history = await completed(0);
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
    if (next.closed) {
      historyOffset = 0;
      history = await completed(0);
    }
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

  let supplied: Snapshot | undefined;
  let profile: BuildSelection | null = null;
  const latestBySource = new Map<string, number>();
  const createMarket = () =>
    marketBook(
      evidence,
      game,
      active,
      supplied
        ? () => Promise.resolve(supplied ?? null)
        : offlineProvider(replay, {
            revision: active.pool.revision,
            manifest: selection.id,
          }),
    );
  let market = createMarket();
  let refresh = loadPrices(evidence);
  let valuation: ValuationPolicy = "gross";
  let fee = 0;
  let activating = false;
  let stepRates: StepRates = {};
  let exchangeList: ClientState["exchangeUnits"] = [];
  async function loadExchange() {
    const book = market;
    stepRates = {};
    exchangeList = [];
    if (!exchangeAvailable(game)) return;
    const ledger = await book
      .exchangeLedger(currentMarket(), aliases)
      .catch(() => null);
    if (book === market && ledger) {
      exchangeList = exchangeUnits(ledger);
      if (marketAvailable(game))
        stepRates = paymentRates(session, ledger, Date.now());
    }
  }
  let quote: ClientState["quote"] = null;
  const cached = exchangeAvailable(game)
    ? await savedPrices(evidence)
    : undefined;
  let feed: ClientState["feed"] = cached
    ? { at: cached.at, next: feedStatus(cached).next, failed: !!cached.failed }
    : null;
  let leagues = cached?.leagues ?? [];
  let enabled = !!cached?.id.startsWith("ggg:");
  let background: ReturnType<typeof refresh> | undefined;
  let retryAfter = 0;
  function acceptFeed(row: Awaited<ReturnType<typeof refresh>>) {
    feed = { at: row.at, next: feedStatus(row).next, failed: !!row.failed };
    leagues = row.leagues ?? leagues;
    enabled = true;
  }
  function canRefresh() {
    return (
      !quitting &&
      !activating &&
      !replay &&
      !supplied &&
      permits("refresh") &&
      exchangeAvailable(game)
    );
  }
  function refreshDue() {
    if (
      !enabled ||
      !feed ||
      background ||
      Date.now() < Math.max(feed.next, retryAfter) ||
      !canRefresh()
    )
      return;
    const source = refresh;
    // Keep network latency out of the scan queue. The manual path shares this request.
    const request = source();
    background = request;
    void request
      .then((row) =>
        serial(async () => {
          if (source !== refresh || !canRefresh()) return;
          acceptFeed(row);
          await loadExchange();
          if (scan && priced) refreshEstimate();
          else publish();
        }),
      )
      .catch(() => {
        retryAfter = Date.now() + 300000;
      })
      .finally(() => {
        if (background === request) background = undefined;
      });
  }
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
    return { ...scope, unit: historicalAccount(scope) };
  }
  let overlays: ReturnType<typeof reconcileScans>["overlays"] = new Map();
  const evaluations = evaluationGate(inspectionScope().key);
  let ageTimer: ReturnType<typeof setTimeout> | undefined;
  function environment() {
    return { active, game, scope: currentMarket(), profile, overlays };
  }
  async function reconcileJournal(only?: Equipment) {
    const env = environment(),
      store = evidence;
    if (!only) overlays = new Map();
    if (
      !permits("inspect") ||
      inspectionContext(env).error ||
      env.active.diagnostic
    )
      return;
    const scope = scanScope(env);
    const stopped = () =>
      quitting ||
      store !== evidence ||
      env.game !== game ||
      env.active !== active;
    const rows = await store.gameScans(
      scope.league,
      scope.patch,
      only?.base ? [only.category, only.base] : null,
    );
    if (stopped()) return;
    const result = reconcileScans(env, rows.map(decode), only);
    if (result.updates.length) await store.save(result.updates.map(record));
    if (!stopped()) overlays = result.overlays;
  }
  function inspectionScope() {
    return inspectionContext(environment(), scan);
  }
  // Public request tokens must not repeat when another profile or process starts.
  const nonce = randomInt(2 ** 48 - 1);
  const publicToken = () => nonce + evaluations.current.token;
  let inspectionId = 0;
  let source: "game" | "paste" = "paste";
  let observations: ClientState["observations"] = [],
    asks: ClientState["asks"] = null;
  let failure: string | null = null;

  function publish() {
    if (!quitting) push(clientState());
  }

  function refreshEstimate(
    newScan = false,
    done?: (card: ClientState["result"], blocked: boolean) => void,
  ) {
    quote = null;
    clearTimeout(ageTimer);
    const id = evaluations.begin(inspectionScope().key);
    const ticket = inspectionId;
    failure = null;
    observations = [];
    asks = null;
    priced = undefined;
    publish();
    if (!scan || quitting) return;
    const current = () =>
      !quitting &&
      ticket === inspectionId &&
      evaluations.accepts(id) &&
      id.key === inspectionScope().key;
    const prepared = inspectEquipment(scan, environment());
    const latest = pinItem(scan, prepared.item.pool);

    void market
      .read(accountingScope(), latest)
      .then((data) =>
        serial(async () => {
          if (current() && scan && !activating) {
            const now = Date.now(),
              scope = currentMarket();
            const file = join(evidenceHome, "captures.sqlite");
            const rollView = prepared.item.pool;
            const comparison = marketAvailable(game)
              ? localAsks(file, scan, scope, now)
              : undefined;
            const result = finishInspection(
              { ...prepared, scope },
              {
                market:
                  valuation === "gross"
                    ? data
                    : {
                        ...data,
                        ...projectMarket(data, valuation, fee),
                      },
                source,
                session: permits("step") ? session : null,
                profiles: prefs.profiles(),
                small: prefs.read().small,
                now,
                scanId: ticket,
                newScan,
                pinnedMatches: false,
              },
              {
                comparison: () => comparison,
                signals: () =>
                  marketAvailable(game) && rollView?.input
                    ? askSignals(
                        file,
                        {
                          base: rollView.input.base,
                          league: scope.league,
                          patch: scope.patch,
                        },
                        now,
                      )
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
            stepRates = paymentRates(session, data.ledger, Date.now());
            observations = data.items.map((o) => ({
              id: o.id,
              purpose: o.type,
              amount: o.original,
              currency: o.currencyId,
              note: o.note ?? "",
              at: o.at,
              corrects: o.corrects,
            }));
            asks = comparison?.current
              ? {
                  median: comparison.current.median,
                  count: comparison.current.count,
                  oldest: comparison.current.oldest,
                }
              : null;
            priced = result;
            publish();
            if (done) {
              const card = inspectionCard(result);
              if (data.ledger && card.amount !== null && !card.stale) {
                const ledger = data.ledger;
                const targets =
                  prefs.read().scanUnits ??
                  defaultScanUnits(exchangeUnits(ledger));
                card.price =
                  scanPrice(
                    card.amount,
                    ledger.names[card.unit] ?? card.unit,
                    ledger,
                    targets,
                    now,
                  ) ?? card.price;
              }
              done(card, !marketAvailable(game));
            }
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
          done?.(null, !marketAvailable(game));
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
      manifest: selection.id,
      capabilities: selection.blocked ? [] : [...selection.capabilities],
      valuation,
      fee,
      scope: ctx.key,
      review: reviewInfo(home),
      builds: active.builds.map((x) => ({
        id: x.build.id,
        name: x.build.name,
        factor: x.factor,
      })),
      settings: {
        scanUnits: defaultScanUnits(units),
        ...prefs.read(),
        shortcut: prefs.shortcut(),
      },
      observations,
      asks,
      leagues,
      favourites: prefs
        .pins()
        .filter((x) => x[1] === 1)
        .map((x) => x[0]),
      exchangeUnits: exchangeList.length ? exchangeList : groupUnits(units),
      quote,
      feed,
      token: publicToken(),
      error: failure,
      pending: !failure && !priced && scan ? scan.name : null,
      result: priced ? inspectionCard(priced) : null,
      knowledge: {
        version: game?.version || release.version,
        build: game?.build ?? "Unknown",
        patch: scope.patch,
        league: scope.league,
        revision: active.pool.revision,
        source: active.pool.source,
        checked: active.pool.checked,
        status: active.status,
        blocked: selection.blocked || !!ctx.error,
        detail:
          active.diagnostic ||
          ctx.error ||
          (compatibility(game) === "family"
            ? "Client " +
              game?.version +
              " · using reviewed " +
              release.patch +
              " family definitions. Unmatched modifiers require Manual Review."
            : compatibility(game) === "hotfix"
              ? "Client " + game?.version + " confirmed after Steam update."
              : ""),
      },
      profile: profiles.active,
      profiles,
      limits: limits(profiles),
      ...policyState(
        profiles,
        units,
        active.currencies.has(legacyUnits.reference)
          ? legacyUnits.reference
          : "",
        scope.accounting,
        scope.display,
      ),
      history,
      historyOffset,
      ...(capture ? { capture } : {}),
      session: sessionInfo(
        session,
        stepRates,
        units.find((u) => active.currencies.get(u.id) === echoName)?.id ?? null,
      ),
    };
  }

  function clearInspection() {
    inspectionId++;
    scan = undefined;
    refreshEstimate();
  }
  async function dispatch(
    cmd: Request,
    live: () => boolean,
    origin: "game" | "paste" = "paste",
    done?: (card: ClientState["result"], blocked: boolean) => void,
  ): Promise<Reply> {
    if (quitting || !live() || ("token" in cmd && cmd.token !== publicToken()))
      return {
        ok: false,
        code: "stale",
        message: "This evaluation has changed.",
      };
    if (!permits(cmd.op) || (activating && cmd.op !== "read"))
      return {
        ok: false,
        code: "unsupported",
        message: "Capability unavailable for this release.",
      };
    if (cmd.op === "buildProfile") {
      if (cmd.profile && !active.currencies.has(cmd.profile.unit))
        throw Error("Unavailable budget unit");
      profile = cmd.profile;
      refreshEstimate();
    } else if (cmd.op === "valuation") {
      valuation = cmd.policy;
      fee = cmd.policy === "net" ? cmd.fee : 0;
      refreshEstimate();
    } else if (cmd.op === "activate") {
      await recheckBuild();
      let rejected = false;
      await serial(async () => {
        const review = reviewInfo(home);
        if (
          !review?.approved ||
          review.digest !== cmd.digest ||
          !live() ||
          quitting ||
          cmd.token !== publicToken()
        )
          throw Error("Stale approval");
        const item = scan?.itemText;
        const original = scan;
        activating = true;
        clearInspection();
        try {
          const next = scopedKnowledge(
            home,
            bootstrap,
            defaults[0]!,
            game,
            cmd.digest,
          );
          if (!next.accepted) {
            scan = original;
            rejected = true;
            return;
          }
          const nextHome = next.bundledEvidence
            ? home
            : evidenceDirectory(home, next.pool.revision);
          const prior = evidence;
          const store =
            nextHome === evidenceHome
              ? prior
              : nextHome === home
                ? storage
                : await evidenceStore(nextHome, workerRoot, next.pool.revision);
          supplied = undefined;
          profile = null;
          latestBySource.clear();
          active = next;
          pools.splice(0, pools.length, next.pool);
          evidenceHome = nextHome;
          evidence = store;
          capture = undefined;
          quote = null;
          feed = null;
          leagues = [];
          market = createMarket();
          stepRates = {};
          exchangeList = [];
          enabled = false;
          refresh = loadPrices(evidence);
          await background?.catch(() => undefined);
          if (prior !== storage && prior !== store) await prior.close();
          await reconcileJournal();
          history = await completed(0);
          historyOffset = 0;
          const parsed = item && parseItem(item, active.acquisition);
          scan = parsed && parsed.status === "Item" ? parsed : undefined;
        } catch (error) {
          blockRelease();
          throw error;
        } finally {
          activating = false;
          refreshEstimate();
        }
      });
      if (rejected)
        return {
          ok: false,
          code: "unsupported",
          message: "Knowledge quarantined. Previous data remains active.",
        };
    } else if (cmd.op === "capture") {
      if (cmd.command && "enable" in cmd.command)
        return {
          ok: false,
          code: "unsupported",
          message: "Windows permission requires Studio.",
        };
      const store = openCaptures(join(evidenceHome, "captures.sqlite"));
      try {
        if (cmd.command) store.change(cmd.command);
        acceptCaptures({
          enabled: false,
          busy: false,
          status: "Local review",
          rows: store.list(),
        });
      } finally {
        store.close();
      }
      if (cmd.command) refreshEstimate();
    } else if (cmd.op === "approve") {
      approveReview(home, cmd.digest);
      refreshEstimate();
    } else if (cmd.op === "settings") {
      prefs.save({
        ...prefs.read(),
        size: cmd.size,
        corner: cmd.corner,
        ...(cmd.scanUnits ? { scanUnits: cmd.scanUnits } : {}),
      });
      prefs.setShortcut(cmd.shortcut);
      refreshEstimate();
    } else if (cmd.op === "quote") {
      const ledger = await market.exchangeLedger(currentMarket(), aliases);
      if (quitting || !ledger || !live() || cmd.token !== publicToken())
        throw Error("Unavailable");
      const fx = currencyService(ledger),
        now = Date.now();
      const q = fx.quote(cmd.amount, cmd.from, cmd.to, now);
      quote = {
        ratio: fx.quote(1, cmd.from, cmd.to, now).amount,
        from: cmd.from,
        to: cmd.to,
        input: cmd.amount,
        amount: q.amount,
        route: q.route,
        at: q.at,
        confidence: q.confidence,
        trusted: q.trusted,
        reason: q.reason,
        source:
          q.route.length === 1
            ? "Identity"
            : q.route
                .slice(1)
                .map((id, i) =>
                  ledger.manual.some(
                    (p) =>
                      (p.from === q.route[i] && p.to === id) ||
                      (p.to === q.route[i] && p.from === id),
                  )
                    ? "Manual"
                    : (supplied?.source ?? "Exchange"),
                )
                .join(" + "),
      };
    } else if (
      cmd.op === "record" ||
      cmd.op === "reference" ||
      cmd.op === "rates" ||
      cmd.op === "refresh" ||
      cmd.op === "favourite" ||
      cmd.op === "league"
    ) {
      await serial(async () => {
        if (!live() || quitting || cmd.token !== publicToken())
          throw Error("Stale");
        const valid = (id: string) =>
          clientState().units.some((x) => x.id === id);
        if (cmd.op === "record") {
          if (
            !priced ||
            !scan ||
            !valid(cmd.currency) ||
            (cmd.corrects &&
              !observations.some(
                (x) => x.id === cmd.corrects && x.purpose === cmd.purpose,
              ))
          )
            throw Error("Invalid observation");
          const id = "receipt:" + cmd.key,
            pin = pinItem(scan, priced.view);
          if (
            (await evidence.get("market", id)) ||
            cmd.token !== publicToken() ||
            !live()
          )
            throw Error("Duplicate or stale");
          await market.save(
            currentMarket(),
            pin,
            {
              kind: "item",
              id: pin.id,
              type: cmd.purpose,
              value: String(cmd.value),
              currency: cmd.currency,
              note: cmd.note,
            },
            { id, ...(cmd.corrects ? { corrects: cmd.corrects } : {}) },
          );
          if (cmd.purpose === "Sale") history = await completed(historyOffset);
        } else if (cmd.op === "reference") {
          if (!valid(cmd.account) || !valid(cmd.display))
            throw Error("Unavailable currency");
          prefs.setMarketScope({
            ...currentMarket(),
            accounting: cmd.account,
            display: cmd.display,
          });
        } else if (cmd.op === "league") {
          if (selection.sequence || !leagues.includes(cmd.league))
            throw Error("Invalid league");
          prefs.setMarketScope({ ...currentMarket(), league: cmd.league });
        } else if (cmd.op === "favourite") {
          if (!clientState().exchangeUnits.some((unit) => unit.id === cmd.id))
            throw Error("Unknown");
          prefs.pins(cmd.id, cmd.enabled ? 1 : 0);
        } else if (cmd.op === "rates")
          await market.save(currentMarket(), null, {
            kind: "rates",
            raw: cmd.raw,
            source: "manual",
          });
        else {
          if (replay || supplied || !exchangeAvailable(game))
            throw Error("Refresh unavailable");
          const row = await refresh();
          acceptFeed(row);
        }
        if (
          cmd.op === "league" ||
          cmd.op === "refresh" ||
          cmd.op === "rates" ||
          cmd.op === "reference"
        )
          await loadExchange();
        if (cmd.op === "league" || cmd.op === "refresh")
          await reconcileJournal();
        refreshEstimate();
      });
    } else if (cmd.op === "check") {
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
      if (origin === "game") {
        const store = evidence;
        await serial(async () => {
          if (
            !live() ||
            quitting ||
            ticket !== inspectionId ||
            store !== evidence
          )
            return;
          const report = journalReport(parsed, environment());
          await evidenceJournal(evidence, () => [active.pool]).save(report);
          if (report.checks.length) await reconcileJournal(parsed);
        });
        if (
          !live() ||
          quitting ||
          ticket !== inspectionId ||
          store !== evidence
        )
          return {
            ok: false,
            code: "stale",
            message: "Inspection superseded.",
          };
      }
      source = origin;
      scan = parsed;
      refreshEstimate(true, done);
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
    } else if (cmd.op === "history") {
      const rows = await completed(cmd.offset);
      if (!live() || cmd.token !== publicToken()) throw Error("Stale");
      history = rows;
      historyOffset = cmd.offset;
    } else if (cmd.op === "session" || cmd.op === "step") {
      let problem = "";
      if (
        cmd.op === "step" &&
        (cmd.command.op === "confirm" || cmd.command.op === "reveal")
      )
        await recheckBuild();
      await serial(async () => {
        if (
          !live() ||
          cmd.token !== publicToken() ||
          cmd.id !== (session && !session.closed ? session.id : null) ||
          cmd.revision !== (session && !session.closed ? session.revision : 0)
        ) {
          problem =
            "This session has changed. Check the latest step before retrying.";
          return;
        }
        if (
          cmd.op === "step" &&
          (cmd.command.op === "confirm" || cmd.command.op === "reveal")
        ) {
          const c = cmd.command;
          const echoId = [...active.currencies].find(
            ([, name]) => name === echoName,
          )?.[0];
          const ids =
            c.op === "confirm"
              ? [c.currency, ...(c.additional ?? [])]
              : c.echo
                ? [echoId ?? ""]
                : [];
          const amounts =
            c.op === "confirm"
              ? [c.quantity, ...(c.additionalQuantities ?? [])]
              : c.echo
                ? [1]
                : [];
          const ctx = inspectionContext(environment(), session?.pending?.item);
          const reject = (message: string) => {
            problem = message;
          };
          if (
            ids.length !== amounts.length ||
            ids.some((id) => {
              const currency = active.resources.get(id);
              return (
                !currency ||
                !active.currencies.has(currency.id) ||
                active.blocked.has(currency.name)
              );
            })
          )
            return reject("Choose an active currency from the list.");
          if (
            !session?.pending ||
            !compatible(session.current, session.pending) ||
            session.current.context?.key !== ctx.key ||
            session.pending.context?.key !== ctx.key ||
            ctx.key !== inspectionScope().key
          )
            return reject(
              "These scans no longer match the active item, build or league. Check the session before confirming.",
            );
          // Logging an explicit payment does not approve any gameplay rule.
          if (
            c.op === "reveal" &&
            (!revealSide(session) || (!c.echo && (c.cost !== 0 || c.estimated)))
          )
            return reject("Check the revealed modifier and payment.");
          if (c.estimated) {
            if (
              c.cost === null ||
              c.cost !==
                combinedTotal(
                  ids.map((id, i) => ({
                    rate: stepRates[id],
                    quantity: amounts[i]!,
                  })),
                  Date.now(),
                )
            )
              return reject(
                "The estimate changed. Review the current price or enter the actual total.",
              );
          }
          if (ctx.error) return reject(ctx.error);
          if (
            session.routePin &&
            !clientState().result?.routes.some(
              (r) => r.key === session?.routePin,
            )
          )
            return reject(
              "The pinned route is unavailable. Review the route before confirming.",
            );
          if (
            amounts.some((q) => q > 100000) ||
            (cmd.command.cost !== null && cmd.command.cost > 1e12)
          )
            return reject("Check the quantity and total cost.");
        }
        await persist(
          sessionCommand(
            cmd.op === "step"
              ? cmd.command
              : cmd.action === "ignore"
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
      if (problem) return { ok: false, code: "invalid", message: problem };
    } else if (cmd.op !== "read")
      return { ok: false, code: "invalid", message: "Unavailable command." };
    return { ok: true, state: clientState() };
  }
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
      game?.source !== detected?.source ||
      game?.build !== detected?.build ||
      game?.version !== detected?.version ||
      game?.patch !== detected?.patch
    ) {
      game = detected;
      market = createMarket();
      await serial(reconcileJournal);
      await loadExchange();
      refreshEstimate();
    }
  }
  await reconcileJournal();
  if (cached || session?.pending) await loadExchange();
  refreshDue();
  const exchangeTimer = setInterval(refreshDue, 30000);
  const buildTimer = setInterval(() => {
    void recheckBuild();
  }, 30000);
  return {
    read: clientState,
    async quickTrade(scan: TradeScan) {
      await recheckBuild();
      const token = publicToken();
      if (!permits("quote") || !exchangeAvailable(game))
        return "Price unavailable";
      const scope = currentMarket();
      const ledger = await market.exchangeLedger(scope, aliases);
      if (!ledger || token !== publicToken() || quitting)
        return "Price unavailable";
      return tradePrice(
        scan,
        ledger,
        prefs.read().scanUnits ?? defaultScanUnits(exchangeUnits(ledger)),
        Date.now(),
      );
    },
    async supply(token: number, input: unknown): Promise<Reply> {
      await serial(async () => {
        if (
          quitting ||
          activating ||
          token !== publicToken() ||
          !permits("quote") ||
          !marketAvailable(game)
        )
          throw Error("Stale provider");
        const { league, patch } = currentMarket();
        const next =
          input === null
            ? undefined
            : validatedSnapshot(
                {
                  league,
                  patch,
                  manifest: selection.id,
                  revision: active.pool.revision,
                },
                input,
                Date.now(),
              );
        if (
          next?.pairs.some(
            ([a, b]) => !active.currencies.has(a) || !active.currencies.has(b),
          )
        )
          throw Error("Unknown currency");
        if (next) {
          const key = JSON.stringify([league, patch, next.source]);
          if (next.at < (latestBySource.get(key) ?? 0))
            throw Error("Stale provider");
          latestBySource.set(key, next.at);
        }
        supplied = next;
        market = createMarket();
        refreshEstimate();
        await Promise.resolve();
      });
      return { ok: true, state: clientState() };
    },
    get evidenceHome() {
      return evidenceHome;
    },
    permits,
    acceptCaptures,
    refreshEstimate,
    async captureContext() {
      await recheckBuild();
      const scope = currentMarket(),
        at = Date.now();
      if (!exchangeAvailable(game) || !scope.league)
        throw Error("Verify game and league");
      if (!marketAvailable(game)) {
        // Preserve raw asking prices across hotfixes without pricing equipment.
        if (!game?.build) throw Error("Verify game build");
        return {
          league: scope.league,
          patch: "build:" + game.build,
          at,
          rates: [],
        };
      }
      const data = await market.read(scope, null);
      return {
        league: scope.league,
        patch: scope.patch,
        at,
        rates: captureRates(data, at),
        ...(data.ledger ? { ledger: data.ledger } : {}),
      };
    },
    acquisition: () => active.acquisition,
    dispatch,
    async close() {
      quitting = true;
      clearInterval(exchangeTimer);
      clearInterval(buildTimer);
      await background?.catch(() => undefined);
      clearTimeout(ageTimer);
      await queue;
      prefs.close();
      await Promise.all([
        storage.close(),
        ...(evidence === storage ? [] : [evidence.close()]),
      ]);
    },
  };
}
