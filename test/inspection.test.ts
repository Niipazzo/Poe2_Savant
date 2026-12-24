import { it, expect, vi } from "vitest";
import { inspector, waitForScanRelease } from "../src/inspection";
import { normal } from "./item-samples";
it("waits for both Alt and 2 before copying and cancels on focus loss", async () => {
  const held = new Set([18, 50]);
  const pause = vi.fn(async () => {
    if (held.has(18)) held.delete(18);
    else held.delete(50);
    await Promise.resolve();
  });
  expect(
    await waitForScanRelease(
      (k) => held.has(k),
      () => true,
      pause,
    ),
  ).toBe(true);
  expect(pause).toHaveBeenCalledTimes(2);
  held.add(18);
  expect(
    await waitForScanRelease(
      (k) => held.has(k),
      () => false,
      pause,
    ),
  ).toBe(false);
  expect(
    await waitForScanRelease(
      () => true,
      () => true,
      () => Promise.resolve(),
    ),
  ).toBe(false);
});
it("reads once only for a fresh manual copy and clears stale results", async () => {
  const io = {
    game: vi.fn(() => 42),
    sequence: vi.fn(() => 2),
    copy: vi.fn(() => true),
    read: vi.fn(() => normal),
    wait: vi.fn(async () => {
      await Promise.resolve();
    }),
  };
  const show = vi.fn();
  const inspect = inspector(io, show);
  expect(io.sequence).not.toHaveBeenCalled();
  io.sequence.mockReturnValueOnce(1);
  await Promise.all([inspect(), inspect()]);
  expect(io.copy).toHaveBeenCalledTimes(1);
  expect(show).toHaveBeenLastCalledWith(
    expect.objectContaining({ base: "Divine Crown" }),
  );
  await inspect();
  expect(show).toHaveBeenLastCalledWith({ status: "Unchanged" });
  io.game.mockReturnValue(0);
  await inspect();
  expect(io.read).toHaveBeenCalledTimes(1);
  expect(io.copy).toHaveBeenCalledTimes(2);
});
it.each(["focus", "copy", "owner", "empty", "invalid"])(
  "fails closed on %s without another copy",
  async (reason) => {
    let current = 10;
    const io = {
      game: () => current,
      sequence: vi
        .fn()
        .mockReturnValueOnce(8)
        .mockReturnValue(9) as () => number,
      copy: vi.fn(() => reason !== "copy"),
      wait: () => {
        if (reason === "focus") current = 11;
        return Promise.resolve();
      },
      read: vi.fn(() =>
        reason === "owner" ? null : reason === "empty" ? "" : "not an item",
      ),
    };
    const show = vi.fn();
    await inspector(io, show)();
    expect(io.copy).toHaveBeenCalledTimes(1);
    expect(io.read).toHaveBeenCalledTimes(
      ["focus", "copy"].includes(reason) ? 0 : 1,
    );
    expect(show).toHaveBeenNthCalledWith(1, { status: "Reading" });
    expect(show).toHaveBeenLastCalledWith({
      status: {
        invalid: "Invalid",
        copy: "Blocked",
        focus: "Focus",
        owner: "Failed",
        empty: "Failed",
      }[reason],
    });
  },
);
it("accepts identical text from distinct fresh copies", async () => {
  let generation = 1;
  const read = vi.fn(() => normal);
  const inspect = inspector(
    {
      game: () => 4,
      sequence: () => generation,
      copy: () => {
        generation++;
        return true;
      },
      wait: () => Promise.resolve(),
      read,
    },
    () => undefined,
  );
  await inspect();
  await inspect();
  expect(read).toHaveBeenCalledTimes(2);
});
it("waits for Alt release and cancels if focus changes", async () => {
  let pid = 1;
  const copy = vi.fn(() => true);
  const io = {
    game: () => pid,
    release: () => {
      pid = 2;
      return Promise.resolve(true);
    },
    copy,
    sequence: () => 1,
    wait: () => Promise.resolve(),
    read: () => normal,
  };
  await inspector(io, vi.fn())();
  expect(copy).not.toHaveBeenCalled();
});
it("accepts delayed updates without extra copies or clipboard reads", async () => {
  let generation = 7,
    ticks = 0;
  const copy = vi.fn(() => true),
    read = vi.fn(() => normal),
    show = vi.fn();
  await inspector(
    {
      game: () => 1,
      sequence: () => generation,
      copy,
      wait: () => {
        if (++ticks === 9) generation++;
        return Promise.resolve();
      },
      read,
    },
    show,
  )();
  expect(show).toHaveBeenLastCalledWith(
    expect.objectContaining({ base: "Divine Crown" }),
  );
  expect(copy).toHaveBeenCalledTimes(1);
  expect(read).toHaveBeenCalledTimes(1);
});
it("reports an Alt timeout without sending copy", async () => {
  const copy = vi.fn(() => true),
    show = vi.fn();
  await inspector(
    {
      game: () => 1,
      release: () => Promise.resolve(false),
      sequence: () => 1,
      copy,
      wait: () => Promise.resolve(),
      read: () => normal,
    },
    show,
  )();
  expect(copy).not.toHaveBeenCalled();
  expect(show).toHaveBeenLastCalledWith({ status: "Held" });
});
it.each([true, false])(
  "requires a fresh event when Windows reports zero (changed=%s)",
  async (changed) => {
    const close = vi.fn(),
      read = vi.fn(() => normal),
      copy = vi.fn(() => true),
      show = vi.fn();
    await inspector(
      {
        game: () => 1,
        sequence: () => 0,
        watchChange: () => ({ changed: () => changed, close }),
        copy,
        wait: () => Promise.resolve(),
        read,
      },
      show,
    )();
    expect(copy).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledTimes(changed ? 1 : 0);
    expect(close).toHaveBeenCalledOnce();
    expect(show).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: changed ? "Item" : "Unchanged" }),
    );
  },
);
