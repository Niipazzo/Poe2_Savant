import { Worker } from "node:worker_threads";
import { join } from "node:path";
import type { CaptureView, Context } from "./capture";
import type { Task } from "./capture-worker";
import type { Frame } from "./ocr";
type Result = Pick<CaptureView, "rows" | "status">;
export function captureService(
  home: string,
  root: string,
  bind: (cb?: (get: () => Frame) => void) => boolean,
  context: () => Promise<Context>,
  notify: () => void,
  accepted: () => void = () => {},
) {
  let enabled = false,
    busy = false,
    status = "",
    generation = 0,
    worker: Worker | undefined;
  function run(input: Omit<Task, "file">) {
    return new Promise<Result>((resolve, reject) => {
      const task: Task = { file: join(home, "captures.sqlite"), ...input };
      const job = new Worker(join(root, "capture-worker.cjs"), {
        workerData: task,
      });
      if (input.scan) worker = job;
      const timer = setTimeout(() => {
        void job.terminate();
        reject(Error("Timeout"));
      }, 60000);
      job.once("exit", () => {
        clearTimeout(timer);
        reject(Error("Stopped"));
      });
      job.once("error", () => reject(Error("Worker failed")));
      job.once("message", (value: Result | { failure: string }) => {
        clearTimeout(timer);
        void job.terminate();
        if ("failure" in value) reject(Error(value.failure));
        else resolve(value);
      });
    });
  }
  const queue: { frame: Frame; scope: Promise<Context | string> }[] = [];
  let missed = 0,
    completed = 0,
    failed = 0,
    lastFailure = "";
  function progress() {
    const skipped = missed ? " · Queue full, skipped " + missed : "";
    const errors = failed ? " · " + failed + " failed · " + lastFailure : "";
    status =
      (queue.length
        ? "Reading " + queue.length + " remaining…"
        : completed > 1
          ? completed + " captures processed"
          : status) +
      errors +
      skipped;
    notify();
  }
  async function drain(token: number) {
    busy = true;
    while (queue.length && token === generation) {
      const next = queue[0]!;
      try {
        const scope = await next.scope;
        if (token !== generation) return;
        if (typeof scope === "string") throw Error(scope);
        const result = await run({
          scan: { frame: next.frame, context: scope },
        });
        if (token !== generation) return;
        status = result.status;
        completed++;
      } catch (error) {
        if (token !== generation) return;
        lastFailure =
          error instanceof Error ? error.message : "Processing unavailable";
        failed++;
        status = completed
          ? completed + " captures processed"
          : "Capture failed";
      }
      worker = undefined;
      queue.shift();
      busy = queue.length > 0;
      progress();
    }
  }
  function take(get: () => Frame) {
    if (!enabled) return;
    if (queue.length >= 5) {
      missed++;
      progress();
      return;
    }
    if (!busy) {
      missed = 0;
      completed = 0;
      failed = 0;
      lastFailure = "";
    }
    try {
      const frame = get();
      queue.push({
        frame,
        scope: context().catch((e: unknown) =>
          e instanceof Error ? e.message : "Capture context unavailable",
        ),
      });
    } catch (error) {
      lastFailure =
        error instanceof Error ? error.message : "Windows capture unavailable";
      failed++;
      status = "Capture failed";
      progress();
      return;
    }
    accepted();
    if (!busy) void drain(generation);
    progress();
  }
  function stop() {
    generation++;
    queue.length = 0;
    busy = false;
    enabled = false;
    bind();
    if (worker) void worker.terminate();
  }
  return {
    stop,
    async request(command: unknown): Promise<CaptureView> {
      if (command !== undefined && (!command || typeof command !== "object"))
        throw Error("Invalid request");
      if (command && "enable" in command) {
        if (command.enable === true) {
          enabled = bind(take);
          status = enabled ? "Ready · Alt+5" : "Alt+5 unavailable";
        } else if (command.enable === false) {
          stop();
          status = "Disabled";
        } else throw Error("Invalid request");
        command = undefined;
      }
      const result = await run(
        command === undefined
          ? {}
          : { command: command as NonNullable<Task["command"]> },
      );
      return { enabled, busy, status, rows: result.rows };
    },
  };
}
