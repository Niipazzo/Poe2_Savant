import "../../src/startupRelease";
import { parentPort, workerData } from "node:worker_threads";
import { createRuntime } from "./runtime";
import { decodeRequest } from "../framework";
const port = parentPort!;
const runtime = await createRuntime(
  process.env.LOCALAPPDATA!,
  import.meta.dirname,
  workerData.replay as string | undefined,
  (state) => port.postMessage({ state }),
);
port.on("message", async ({ id, input, close }) => {
  try {
    if (close) {
      await runtime.close();
      port.postMessage({ id, closed: true });
      port.close();
      return;
    }
    const cmd = decodeRequest(input);
    const reply = cmd
      ? await runtime.dispatch(cmd, () => true)
      : {
          ok: false,
          code: "invalid",
          message: "Unsupported command or protocol version.",
        };
    port.postMessage({ id, reply });
  } catch {
    port.postMessage({
      id,
      reply: {
        ok: false,
        code: "unavailable",
        message: "Operation unavailable for this profile.",
      },
    });
  }
});
port.postMessage({ ready: true });
