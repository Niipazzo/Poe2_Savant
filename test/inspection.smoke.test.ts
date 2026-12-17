import { expect, it } from "vitest";
import { copyKeys } from "../src/windows";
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
