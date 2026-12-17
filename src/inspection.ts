import { parseItem, type Inspection } from "./parser";
type Source = {
  game: () => number;
  release?: () => Promise<boolean>;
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
export function inspector(io: Source, show: (result: Inspection) => void) {
  let busy = false;
  return async () => {
    if (busy) return;
    busy = true;
    try {
      const pid = io.game();
      if (!pid) return;
      show({ status: "Reading" });
      if (io.release && !(await io.release())) return show({ status: "Held" });
      if (io.game() !== pid) return show({ status: "Focus" });
      const before = io.sequence();
      if (!before) return show({ status: "NoSequence" });
      if (io.game() !== pid) return show({ status: "Focus" });
      if (!(await io.copy())) return show({ status: "Blocked" });
      // Wait for a new generation, never poll clipboard contents.
      for (let tick = 0; tick < 24; tick++) {
        await io.wait();
        if (io.game() !== pid) return show({ status: "Focus" });
        const after = io.sequence();
        if (!after || after === before) continue;
        const input = io.read(pid, after);
        if (!input) return show({ status: "Failed" });
        if (typeof input !== "string") {
          if (input.status === "Busy") continue;
          return show(input);
        }
        return show(parseItem(input));
      }
      show({ status: io.sequence() === before ? "Unchanged" : "Busy" });
    } catch {
      show({ status: "Failed" });
    } finally {
      busy = false;
    }
  };
}
