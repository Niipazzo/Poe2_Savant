import { it, expect, vi } from "vitest";
import { inspector } from "../src/inspection";
import { normal } from "./item-samples";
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
  expect(show).toHaveBeenLastCalledWith({ status: "Failed" });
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
      status: reason === "invalid" ? "Invalid" : "Failed",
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
