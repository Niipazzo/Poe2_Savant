import { parseItem, type Inspection } from "./parser";
type Source = {
  game: () => number;
  sequence: () => number;
  copy: () => boolean;
  wait: () => Promise<void>;
  read: (pid: number, sequence: number) => string | null;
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
      const before = io.sequence();
      if (!before || io.game() !== pid || !io.copy()) throw new Error();
      await io.wait();
      const after = io.sequence();
      if (!after || after === before || io.game() !== pid) throw new Error();
      const input = io.read(pid, after);
      if (!input) throw new Error();
      show(parseItem(input));
    } catch {
      show({ status: "Failed" });
    } finally {
      busy = false;
    }
  };
}
