import { Worker } from "node:worker_threads";
import type { Kind, Knowledge, Request, Stat, Observation } from "./records";

export async function openStorage(
  path: string,
  script: string,
  revision?: string,
) {
  const worker = new Worker(script, { workerData: path });
  type Result =
    Knowledge[] | import("./records").EvidencePage | { stats: Stat[] };
  const pending = new Map<
    number,
    { resolve: (value: Result) => void; reject: (reason: Error) => void }
  >();
  let sequence = 0;
  let stopped = false;
  let closing: Promise<void> | undefined;
  function stop() {
    stopped = true;
    for (const entry of pending.values())
      entry.reject(new Error("Local storage unavailable"));
    pending.clear();
  }
  worker.on("error", stop);
  worker.on("exit", stop);
  worker.on("message", ({ id, rows }: { id: number; rows?: Result }) => {
    const entry = pending.get(id);
    pending.delete(id);
    if (rows) entry?.resolve(rows);
    else entry?.reject(new Error("Local storage operation failed"));
  });
  function send(request: Request) {
    return new Promise<Result>((resolve, reject) => {
      if (stopped || closing) throw new Error("Local storage closed");
      const id = ++sequence;
      worker.postMessage({ id, request });
      pending.set(id, { resolve, reject });
    });
  }
  async function query(request: Request) {
    const result = await send(request);
    if (!Array.isArray(result)) throw new Error("Unexpected response");
    return result;
  }
  try {
    await send({ op: "ready" });
  } catch (error) {
    await worker.terminate();
    throw error;
  }
  return {
    revision,
    async observe(rows: Observation[]) {
      const result = await send({ op: "observe", rows });
      if (Array.isArray(result) || !("stats" in result))
        throw new Error("Unexpected response");
      return result.stats;
    },
    async save(rows: Knowledge[]) {
      await send({ op: "save", rows });
    },
    async get(kind: Kind, key: string) {
      return (await query({ op: "get", kind, key }))[0];
    },
    completed: (offset = 0) => query({ op: "completed", offset }),
    sales: (keys: string[]) => query({ op: "sales", keys }),
    rates: (league: string, patch: string) =>
      query({ op: "rates", league, patch }),
    gameScans: (
      league: string,
      patch: string,
      variant: [string, string] | null,
    ) => query({ op: "gameScans", league, patch, variant }),
    recheck: (patch: string, revision: string) =>
      query({ op: "recheck", patch, revision }),
    page: async (mode: string, offset: number) => {
      const page = await send({ op: "page", mode, offset });
      if (!("counts" in page)) throw Error("Invalid page");
      return page;
    },
    find: (kind: Kind, key: string) => query({ op: "find", kind, key }),
    close() {
      closing ??= send({ op: "close" })
        .then(() => undefined)
        .finally(async () => {
          await worker.terminate();
        });
      return closing;
    },
  };
}
