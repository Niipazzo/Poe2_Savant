import { parentPort, workerData } from "node:worker_threads";
import { openCaptures } from "./captureStore";
import { recognise, type Frame } from "./ocr";
import type { CaptureCommand, Context } from "./capture";
export type Task = {
  file: string;
  scan?: { frame: Frame; context: Context };
  command?: Exclude<CaptureCommand, { enable: boolean }>;
};
async function run({ file, scan, command }: Task) {
  const found = scan ? await recognise(scan.frame) : null;
  const store = openCaptures(file);
  try {
    if (command) store.change(command);
    const added =
      found && scan ? store.save(scan.context, found.search, found.rows) : 0;
    return {
      rows: store.list(),
      status: found
        ? found.rows.length
          ? added +
            " new · " +
            (found.rows.length - added) +
            " possible repeats"
          : "No complete supported listings. Check English market results."
        : "",
    };
  } finally {
    store.close();
  }
}
void run(workerData as Task).then(
  (r) => parentPort?.postMessage(r),
  () => parentPort?.postMessage(null),
);
