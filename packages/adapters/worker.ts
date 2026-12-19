import "../../src/startupRelease";
import { parentPort, workerData } from "node:worker_threads";
import { createRuntime } from "./runtime";
import { decodeRequest } from "../framework";
const port = parentPort!;
const runtime = await createRuntime(
  process.env.LOCALAPPDATA!,
  import.meta.dirname,
  (workerData as { replay?: string }).replay,
  (state) => port.postMessage({ state }),
);
async function receive({
  id,
  input,
  close,
  supply,
}: {
  id: number;
  input: unknown;
  close?: boolean;
  supply?: { token: number; snapshot: unknown };
}) {
  try {
    if (close) {
      await runtime.close();
      port.postMessage({ id, closed: true });
      port.close();
      return;
    }
    if (supply) {
      port.postMessage({
        id,
        reply: await runtime.supply(supply.token, supply.snapshot),
      });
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
}
port.on("message", (msg: Parameters<typeof receive>[0]) => void receive(msg));
port.postMessage({ ready: true });
