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
      job.once("message", (value: Result | null) => {
        clearTimeout(timer);
        void job.terminate();
        if (value) resolve(value);
        else reject(Error("Unavailable"));
      });
    });
  }
  function take(get: () => Frame) {
    if (!enabled || busy) return;
    const token = generation;
    busy = true;
    status = "Reading visible asks…";
    notify();
    void (async () => {
      const frame = get();
      const scope = await context();
      if (token !== generation) return;
      const result = await run({ scan: { frame, context: scope } });
      if (token === generation) status = result.status;
    })()
      .catch(() => {
        if (token === generation)
          status =
            "Capture failed. Check foreground game, English Search Results and 16:9 layout.";
      })
      .finally(() => {
        busy = false;
        worker = undefined;
        notify();
      });
  }
  function stop() {
    generation++;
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
