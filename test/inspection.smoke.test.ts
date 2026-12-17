import { trap, waystone } from "./item-samples";
import { expect, it, vi } from "vitest";
import { normal, magic, rare } from "./item-samples";
import { parseItem } from "../src/parser";
import { copyKeys, sendCopy, readFreshItem } from "../src/windows";
it("builds a single Win64 copy chord without sending input @smoke", () => {
  for (const held of [true, false]) {
    const bytes = copyKeys(held);
    const keys = Array.from({ length: bytes.length / 40 }, (_, i) => [
      bytes.readUInt16LE(i * 40 + 8),
      bytes.readUInt32LE(i * 40 + 12),
    ]);
    expect(keys).toEqual(
      held
        ? [
            [67, 0],
            [67, 2],
          ]
        : [
            [17, 0],
            [67, 0],
            [67, 2],
            [17, 2],
          ],
    );
  }
});
it("holds Ctrl through the copy before releasing it @smoke", async () => {
  const events: number[] = [];
  const emit = (b: Buffer) => {
    events.push(b.length / 40);
    return b.length / 40;
  };
  expect(
    await sendCopy(false, emit, () => {
      events.push(0);
      return Promise.resolve();
    }),
  ).toBe(true);
  expect(events).toEqual([3, 0, 1]);
  events.length = 0;
  expect(await sendCopy(true, emit, () => Promise.resolve())).toBe(true);
  expect(events).toEqual([2]);
});
it.each([normal, magic, rare, trap, waystone])(
  "accepts a fresh item without a Windows owner #%# @smoke",
  (text) => {
    const read = vi.fn(() => text);
    const result = readFreshItem(
      12,
      9,
      { foreground: 12, generation: 9, writer: null },
      read,
    );
    expect(typeof result === "string" && parseItem(result).status).toBe("Item");
    expect(read).toHaveBeenCalledTimes(1);
  },
);
it.each([
  [12, 9, 13, "Owner"],
  [12, 9, 0, "Owner"],
  [12, 10, null, "Replaced"],
  [11, 9, null, "Replaced"],
] as const)(
  "blocks a competing writer, failed PID lookup or changed generation before reading %# @smoke",
  (foreground, generation, writer, status) => {
    const read = vi.fn(() => normal);
    expect(
      readFreshItem(12, 9, { foreground, generation, writer }, read),
    ).toEqual({ status });
    expect(read).not.toHaveBeenCalled();
  },
);
it("drops unrelated ownerless text and malformed items @smoke", () => {
  for (const text of [
    "private text",
    "title: X\nsecret: Y",
    normal.replace("Item Level: 81", "private"),
  ]) {
    expect(
      readFreshItem(
        12,
        9,
        { foreground: 12, generation: 9, writer: null },
        () => text,
      ),
    ).toEqual({ status: "Unverified" });
  }
});
