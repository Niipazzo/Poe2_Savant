import { expect, it } from "vitest";
import { copyKeys, sendCopy } from "../src/windows";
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
