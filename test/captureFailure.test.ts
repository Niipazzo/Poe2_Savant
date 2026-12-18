import { expect, it } from "vitest";
import { resolve } from "node:path";
import { captureService } from "../src/captureService";
import type { Frame } from "../src/ocr";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
it("distinguishes empty pixels from focus failure without retrying capture @smoke", async () => {
  const home = mkdtempSync(resolve(tmpdir(), "capture-status-"));
  let take: ((get: () => Frame) => void) | undefined;
  const service = captureService(
    home,
    resolve("dist"),
    (cb) => {
      take = cb;
      return true;
    },
    () => Promise.resolve({ league: "", patch: "", at: 1, rates: [] }),
    () => {},
  );
  try {
    await service.request({ enable: true });
    let reads = 0;
    take!(() => {
      reads++;
      return {
        width: 2560,
        height: 1440,
        data: new Uint8Array(2560 * 1440 * 4),
      };
    });
    take!(() => {
      reads++;
      throw Error();
    });
    await expect
      .poll(async () => (await service.request(undefined)).status)
      .toMatch(/blank.*2560×1440/i);
    expect(reads).toBe(1);
    take!(() => {
      throw Error("Keep PoE2 in focus");
    });
    await expect
      .poll(async () => (await service.request(undefined)).status)
      .toContain("Keep PoE2 in focus");
  } finally {
    service.stop();
    rmSync(home, { recursive: true, force: true });
  }
});
it.runIf(process.platform === "win32")(
  "keeps all bits of sign-extended Windows graphics handles",
  async () => {
    const { graphicsHandle } = await import("../src/grab");
    const handle = 18446744071679840381n;
    expect(graphicsHandle(handle)).toBe(handle);
    expect(() => graphicsHandle(Number(handle))).toThrow();
    expect(graphicsHandle(553718519)).toBe(553718519n);
  },
);
