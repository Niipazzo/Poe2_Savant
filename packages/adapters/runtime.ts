import { changePolicy, policyState } from "../framework";
import {
  inspectionCard,
  receipt,
  sessionInfo,
  type ClientState,
} from "../framework";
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
import {
  approveReview,
  reviewInfo,
  loadKnowledge,
} from "../../src/knowledgeStore";
import { openStorage } from "../../src/storage";
import { marketBook, pinItem } from "../../src/market";
import { askSignals, localAsks } from "../../src/askSignals";
import { detectGame } from "../../src/gameVersion";
import { loadPools } from "../../src/poolStorage";
import { release, type ContextSource } from "../../src/gameContext";
import { reference as bundledPool, selectPool } from "../../src/pools";
import { parseItem } from "../../src/parser";
import type { Equipment } from "../../src/crafting";
import { activeKey, sessionRows, type Session } from "../../src/sessions";
import { currencyService } from "../../src/currencyService";
import { loadPrices, savedPrices } from "../../src/exchange";
import { exchangeLeague } from "../../src/prices";
import { captureRates } from "../../src/captureRates";
import { marketAvailable } from "../../src/market";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { openPreferences } from "../../src/preferences";
import { loadCatalogue } from "../../src/definitions";
import type { Request, Reply } from "../framework";
export async function createRuntime(
  root: string,
  workerRoot: string,
  replay: string | undefined,
  push: (s: ClientState) => void,
) {
  const home = join(root, "PoE2Savant");
  mkdirSync(home, { recursive: true });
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
  let quitting = false;
  let queue = Promise.resolve();
  let priced: PricedInspection | undefined;
  let historyOffset = 0;
  async function completed(offset: number) {
    return (await storage.completed(offset)).flatMap((x) =>
      x.kind === "craft" ? [receipt(x.state)] : [],
    );
  }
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
  const refresh = loadPrices(evidence);
  let quote: ClientState["quote"] = null;
  let feed: ClientState["feed"] = null;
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
  const evaluations = evaluationGate(inspectionScope().key);
  let ageTimer: ReturnType<typeof setTimeout> | undefined;
  function environment() {
    return { active, game, scope: currentMarket() };
  }
  function inspectionScope() {
    return inspectionContext(environment(), scan);
  }
  let inspectionId = 0;
  let source: "game" | "paste" = "paste";
  let observations: ClientState["observations"] = [],
    asks: ClientState["asks"] = null;
  let failure: string | null = null;

  function publish() {
    if (!quitting) push(clientState());
  }
  function refreshEstimate(newScan = false) {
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
            const comparison = localAsks(file, scan, scope, now);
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
                pinnedMatches: false,
              },
              {
                comparison: () => comparison,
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
      review: reviewInfo(home),
      builds: active.builds.map((x) => ({
        id: x.build.id,
        name: x.build.name,
        factor: x.factor,
      })),
      settings: { ...prefs.read(), shortcut: prefs.shortcut() },
      observations,
      asks,
      leagues,
      favourites: prefs
        .pins()
        .filter((x) => x[1] === 1)
        .map((x) => x[0]),
      quote,
      feed,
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
      history,
      historyOffset,
      session: sessionInfo(session),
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
  ): Promise<Reply> {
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
    if (cmd.op === "approve") {
      approveReview(home, cmd.digest);
      refreshEstimate();
    } else if (cmd.op === "settings") {
      prefs.save({ ...prefs.read(), size: cmd.size, corner: cmd.corner });
      prefs.setShortcut(cmd.shortcut);
      refreshEstimate();
    } else if (cmd.op === "quote") {
      const data = await market.read(currentMarket(), null);
      if (!data.ledger || !live() || cmd.token !== evaluations.current.token)
        throw Error("Unavailable");
      const q = currencyService(data.ledger).quote(
        cmd.amount,
        cmd.from,
        cmd.to,
        Date.now(),
      );
      quote = {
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
                  data.ledger!.manual.some(
                    (p) =>
                      (p.from === q.route[i] && p.to === id) ||
                      (p.to === q.route[i] && p.from === id),
                  )
                    ? "Manual"
                    : "Exchange",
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
        if (!live() || quitting || cmd.token !== evaluations.current.token)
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
            cmd.token !== evaluations.current.token ||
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
          if (!valid(cmd.id)) throw Error("Unknown");
          prefs.pins(cmd.id, cmd.enabled ? 1 : 0);
        } else if (cmd.op === "rates")
          await market.save(currentMarket(), null, {
            kind: "rates",
            raw: cmd.raw,
            source: "manual",
          });
        else {
          if (replay || !marketAvailable(game))
            throw Error("Refresh unavailable");
          const row = await refresh();
          feed = { at: row.at, next: row.next, failed: !!row.failed };
          leagues = row.leagues ?? leagues;
        }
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
      source = origin;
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
    } else if (cmd.op === "history") {
      const rows = await completed(cmd.offset);
      if (!live() || cmd.token !== evaluations.current.token)
        throw Error("Stale");
      history = rows;
      historyOffset = cmd.offset;
    } else if (cmd.op === "session" || cmd.op === "step") {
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
  return {
    read: clientState,
    evidenceHome,
    refreshEstimate,
    async captureContext() {
      const scope = currentMarket(),
        at = Date.now();
      if (!marketAvailable(game) || !scope.league)
        throw Error("Verify game and league");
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
      clearInterval(buildTimer);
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
