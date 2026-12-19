export * from "./capabilities";
import { Worker } from "node:worker_threads";
import { resolve, basename } from "node:path";
import { mkdirSync } from "node:fs";
import type { Client, ClientState, Reply } from "../framework";
export type { ClientState, Request, Reply } from "../framework";
import type { Snapshot } from "./capabilities";
export type Runtime = Client & {
  supply: (token: number, snapshot: Snapshot | null) => Promise<Reply>;
  close: () => Promise<void>;
};
export async function openClient(options: {
  root: string;
  replay?: boolean;
}): Promise<Runtime> {
  const root = resolve(options.root);
  if (options.replay && !basename(root).startsWith("savant-replay-"))
    throw Error("Use an isolated replay profile");
  mkdirSync(resolve(root, "PoE2Savant"), { recursive: true });
  const worker = new Worker(new URL("./worker.mjs", import.meta.url), {
    execArgv: [],
    env: { ...process.env, LOCALAPPDATA: root },
    workerData: { replay: options.replay ? root : undefined },
  });
  const listeners = new Set<(s: ClientState) => void>();
  const pending = new Map<number, (reply: Reply) => void>();
  const unavailable: Reply = {
    ok: false,
    code: "unavailable",
    message: "Runtime unavailable.",
  };
  let seq = 0,
    stopped = false,
    closing: Promise<void> | undefined;
  await new Promise<void>((ready, reject) => {
    function stop() {
      stopped = true;
      reject(Error("Runtime startup failed"));
      for (const fn of pending.values()) fn(unavailable);
      pending.clear();
      listeners.clear();
    }
    worker.on("error", stop);
    worker.on("exit", stop);
    worker.on(
      "message",
      (msg: {
        ready?: boolean;
        state?: ClientState;
        id: number;
        reply?: Reply;
      }) => {
        if (msg.ready) {
          ready();
          return;
        }
        if (msg.state) {
          if (!closing && !stopped)
            for (const fn of listeners) fn(structuredClone(msg.state));
          return;
        }
        pending.get(msg.id)?.(msg.reply ?? unavailable);
        pending.delete(msg.id);
      },
    );
  });
  function send(payload: object): Promise<Reply> {
    if (stopped || closing) return Promise.resolve(unavailable);
    return new Promise((done) => {
      const id = ++seq;
      pending.set(id, done);
      try {
        worker.postMessage({ id, ...payload });
      } catch {
        pending.delete(id);
        done({ ok: false, code: "invalid", message: "Invalid payload." });
      }
    });
  }
  return {
    supply: (token, snapshot) => send({ supply: { token, snapshot } }),
    request: (input) => send({ input }),
    subscribe: (fn) => {
      if (!closing && !stopped) listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    close: () =>
      (closing ??= send({ close: true }).then(async () => {
        await worker.terminate();
      })),
  };
}
