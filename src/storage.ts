import { Worker } from "node:worker_threads";
import type { Kind, Knowledge, Request } from "./records";

export async function openStorage(path: string, script: string) {
  const worker = new Worker(script, { workerData: path });
  type Result = Knowledge[];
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
  try {
    await send({ op: "ready" });
  } catch (error) {
    await worker.terminate();
    throw error;
  }
  return {
    async save(rows: Knowledge[]) {
      await send({ op: "save", rows });
    },
    async get(kind: Kind, key: string) {
      return (await send({ op: "get", kind, key }))[0];
    },
    find: (kind: Kind, key: string) => send({ op: "find", kind, key }),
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
