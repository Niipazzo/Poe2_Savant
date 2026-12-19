import { classify } from "./capture";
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
  let found: Awaited<ReturnType<typeof recognise>> | null = null;
  if (scan) {
    const { width, height, data } = scan.frame;
    const size = width + "×" + height;
    let visible = false;
    for (let i = 0; i < data.length; i += 4)
      if (
        (data[i] ?? 0) > 40 ||
        (data[i + 1] ?? 0) > 40 ||
        (data[i + 2] ?? 0) > 40
      ) {
        visible = true;
        break;
      }
    if (!visible)
      return {
        failure:
          "Windows returned a blank frame (" +
          size +
          "). Try borderless windowed mode.",
      };
    try {
      found = await recognise(
        scan.frame,
        Object.values(scan.context.ledger?.labels ?? {}),
      );
    } catch (error) {
      return {
        failure:
          error instanceof Error && error.message === "layout"
            ? "Search Results heading not recognised (" +
              size +
              "). Open English results and keep the heading visible."
            : "Offline OCR failed (" +
              size +
              "). Check the bundled English data and worker.",
      };
    }
  }
  const store = openCaptures(file);
  try {
    if (command) store.change(command);
    const kept =
      found?.rows.filter((row) => classify(row).grade !== "Low") ?? [];
    const discarded = (found?.rows.length ?? 0) - kept.length;
    const added =
      found && scan ? store.save(scan.context, found.search, kept) : 0;
    return {
      rows: store.list(),
      status: found
        ? found.rows.length
          ? added +
            " new · " +
            (kept.length - added) +
            " possible repeats" +
            (discarded ? " · " + discarded + " low confidence discarded" : "")
          : "No complete supported listings. Check English market results."
        : "",
    };
  } finally {
    store.close();
  }
}
void run(workerData as Task).then(
  (r) => parentPort?.postMessage(r),
  () =>
    parentPort?.postMessage({
      failure: "Could not read or save the local capture database.",
    }),
);
