import type { Inspection } from "./parser";
import { parseScan } from "./scanPrice";
type Source = {
  game: () => number;
  release?: () => Promise<boolean>;
  watchChange?: () => { changed: () => boolean; close: () => void } | undefined;
  sequence: () => number;
  copy: () => boolean | Promise<boolean>;
  wait: () => Promise<void>;
  read: (
    pid: number,
    sequence: number,
  ) =>
    | string
    | null
    | {
        status:
          | "Owner"
          | "Unsupported"
          | "Unverified"
          | "Replaced"
          | "Busy"
          | "NoText";
      };
};
export function inspector(
  io: Source,
  show: (result: Inspection) => void,
  acquisition?: () => import("./identities").Acquisition,
) {
  let busy = false;
  return async () => {
    if (busy) return;
    busy = true;
    let watch: ReturnType<NonNullable<Source["watchChange"]>>;
    try {
      const pid = io.game();
      if (!pid) return;
      show({ status: "Reading" });
      if (io.release && !(await io.release())) return show({ status: "Held" });
      if (io.game() !== pid) return show({ status: "Focus" });
      const before = io.sequence();
      if (!before) {
        watch = io.watchChange?.();
        if (!watch) return show({ status: "NoSequence" });
      }
      if (io.game() !== pid) return show({ status: "Focus" });
      if (!(await io.copy())) return show({ status: "Blocked" });
      // Wait for a new generation, never poll clipboard contents.
      for (let tick = 0; tick < 24; tick++) {
        await io.wait();
        if (io.game() !== pid) return show({ status: "Focus" });
        const after = io.sequence();
        if (watch ? !watch.changed() : !after || after === before) continue;
        const input = io.read(pid, after);
        if (!input) return show({ status: "Failed" });
        if (typeof input !== "string") {
          if (input.status === "Busy") continue;
          return show(input);
        }
        return show(parseScan(input, acquisition?.()));
      }
      show({
        status: (watch ? !watch.changed() : io.sequence() === before)
          ? "Unchanged"
          : "Busy",
      });
    } catch {
      show({ status: "Failed" });
    } finally {
      busy = false;
      watch?.close();
    }
  };
}
