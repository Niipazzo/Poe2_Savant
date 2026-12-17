import { trap, waystone } from "./item-samples";
import { it, expect, vi } from "vitest";
import { parseItem } from "../src/parser";
import { analyse } from "../src/catalogue";
import { catalogue } from "../src/definitions";
import { discoveries, tracker } from "../src/discovery";
import { normal, rare } from "./item-samples";
function scan(text: string) {
  const item = parseItem(text);
  if (item.status !== "Item") throw new Error();
  return discoveries(item, analyse(item, catalogue), 123);
}
const sample = normal + "--------\nAdds -2.5(1-4) to 8(7-10) Mystery\n";
it("collects rolls per position, retaining provenance and missing context", () => {
  expect(scan(normal)).toEqual([]);
  const [a] = scan(sample);
  expect(a).toMatchObject({
    at: 123,
    values: [-2.5, 8],
    context: {
      base: "Divine Crown",
      level: 81,
      rarity: "Normal",
      category: "Helmets",
    },
  });
  expect(a?.league).toBeUndefined();
  expect(scan(sample + "--------\nLeague: Test\nPatch: 1.0")[0]).toMatchObject({
    league: "Test",
    patch: "1.0",
  });
  expect(scan(sample + "--------\nNote: ~price 1 div")[0]?.id).toBe(a?.id);
  const [b] = scan(sample.replace("-2.5", "-3"));
  expect(b?.id).not.toEqual(a?.id);
  expect(b?.item).toBe(a?.item);
});
it("retains multi-line unknowns but skips recognised explicit groups", () => {
  const rows = scan(
    rare +
      '{ Suffix Modifier "of Mystery" (Tier: 4) }\n+3 to Mystery\n+4 to Wonder',
  );
  expect(rows.map((r) => r.values)).toEqual([[8], [3], [4]]);
  expect(rows[1]?.context).toMatchObject({ affix: "Suffix", tier: 4 });
});
it("ignores late writes and rejects stale or double confirmations", async () => {
  const notify = vi.fn();
  const write = vi.fn(() =>
    Promise.resolve([{ count: 1, ranges: [], added: false }]),
  );
  const t = tracker(write);
  const rows = scan(sample);
  t.start(rows, notify);
  t.reset();
  await Promise.resolve();
  expect(notify).not.toHaveBeenCalled();
  const id = t.start(rows, notify);
  await Promise.resolve();
  expect(t.confirm("stale")).toBe(false);
  expect(t.confirm(id)).toBe(true);
  expect(t.confirm(id)).toBe(false);
  await Promise.resolve();
  expect(write).toHaveBeenCalledTimes(3);
});
it("reports storage failure without losing inspection", async () => {
  const notify = vi.fn();
  tracker(() => Promise.reject(new Error("disk"))).start(scan(sample), notify);
  await new Promise((resolve) => setImmediate(resolve));
  expect(notify).toHaveBeenCalledWith(
    expect.objectContaining({ state: "failed" }),
  );
});
it("keeps equivalent standard and advanced copies in one series and separates contexts", () => {
  const a = scan(sample)[0]!;
  const advanced = sample.replace(
    "Adds",
    '{ Prefix Modifier "Unusual" (Tier: 3) }\nAdds',
  );
  expect(scan(advanced)[0]?.id).toBe(a.id);
  expect(scan(advanced.replace("(1-4)", "").replace("(7-10)", ""))[0]?.id).toBe(
    a.id,
  );
  expect(scan(sample + "Patch: 1")[0]?.item).not.toBe(a.item);
  expect(scan(sample + "League: Standard")[0]?.item).not.toBe(a.item);
  expect(
    scan(sample.replace(" Mystery", " Mystery (implicit)"))[0]?.item,
  ).not.toBe(a.item);
});
it("preserves both rolls for repeated lines of the same shape", () => {
  const rows = scan(sample + "Adds 4 to 7 Mystery");
  expect(rows.map((row) => row.values)).toEqual([
    [-2.5, 8],
    [4, 7],
  ]);
});
it("separates opposite signs and preserves identical lines under different headers", () => {
  expect(scan(sample.replace("-2.5", "+2.5"))[0]?.item).not.toEqual(
    scan(sample)[0]?.item,
  );
  const rows = scan(
    normal +
      '--------\n{ Prefix Modifier "Misty" }\n+3 to Mystery\n{ Suffix Modifier "of Mystery" }\n+3 to Mystery',
  );
  expect(rows.map((row) => row.context?.affix)).toEqual(["Prefix", "Suffix"]);
  expect(rows[0]?.id).not.toBe(rows[1]?.id);
  expect(rows[0]?.identity).toBe(rows[1]?.identity);
});
it("extracts waystone mods without treating instructions as rolls", () => {
  expect(parseItem(waystone)).toMatchObject({
    base: "Waystone (Tier 12)",
    level: 78,
    name: "Bleak Navigation",
  });
  expect(scan(waystone).map((r) => r.values)).toEqual([[26], [18], [34], [31]]);
});
it("recognises the magic trap and separates its granted skill from modifiers", () => {
  const item = parseItem(trap);
  expect(item).toMatchObject({
    base: "Refined Trap",
    level: 70,
    rarity: "Magic",
  });
  if (item.status === "Item")
    expect(item.properties).toContain("Grants Skill: Shrapnel Trap");
  expect(scan(trap).map((r) => r.values)).toEqual([[1], [11, 177], [5]]);
});
