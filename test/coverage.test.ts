import { release, resolveContext } from "../src/gameContext";
import { expect, it } from "vitest";
import { parseItem } from "../src/parser";
import { analyse } from "../src/catalogue";
import { catalogue } from "../src/definitions";
import { guide } from "../src/strategies";
import { rules, availability } from "../src/coverage";
import { route } from "./item-samples";
const scope = { patch: "1.0", league: "Conquerors of Wraeclast" };
function inspect(text: string, market = scope) {
  const item = parseItem(text);
  if (item.status !== "Item") throw Error("fixture");
  const summary = analyse(item, catalogue);
  return {
    item,
    summary,
    guide: guide(
      item,
      summary,
      resolveContext(release, market, "fixture", item),
    ),
    scope: market,
  };
}
it("keeps all coverage searchable and limits validation to tested transitions", () => {
  expect(new Set(rules.map((r) => r.name)).size).toBe(rules.length);
  for (const r of rules) {
    expect(
      [r.name, r.effect, r.requires, r.limit, r.source, r.patch].every(Boolean),
    ).toBe(true);
    expect(r.source).toMatch(/^https:\/\//);
    expect(r.status === "Validated").toBe(!!r.action);
  }
  expect(rules.filter((r) => r.action)).toHaveLength(3);
});
it.each([
  [route.start, "transmute", "Magic"],
  [route.fast, "augment", "Magic"],
  [route.pair, "regal", "Rare"],
] as const)(
  "checks ordinary boots against the independent progression example %#",
  (text, id, to) => {
    const snap = inspect(text);
    const rule = rules.find((r) => r.action === id)!;
    expect(availability(rule, snap).state).toBe("Eligible");
    expect(snap.guide.next?.to).toBe(to);
    expect(availability(rule, inspect(route.hit)).state).toBe("Blocked");
    expect(availability(rule, inspect(text + "\nMirrored")).state).toBe(
      "Review",
    );
  },
);
it("distinguishes a filled magic item from unsupported or uncertain rules", () => {
  const rule = rules.find((r) => r.action === "augment")!;
  expect(availability(rule, inspect(route.pair)).state).toBe("Blocked");
  for (const market of [
    { ...scope, patch: "" },
    { ...scope, league: "" },
    { ...scope, patch: "9.0" },
    { ...scope, league: "Private League" },
  ]) {
    expect(availability(rule, inspect(route.fast, market)).state).toBe(
      "Review",
    );
  }
  expect(availability(rule, inspect(route.fast + "\nPatch: 0.5.5")).state).toBe(
    "Review",
  );
  expect(
    availability(rule, inspect(route.fast + "\nLeague: Standard")).state,
  ).toBe("Review");
  expect(
    availability(
      rules.find((r) => r.name === "Perfect Orb of Augmentation")!,
      inspect(route.fast),
    ).state,
  ).toBe("Review");
  const { item, summary } = inspect(route.fast);
  expect(
    guide(
      item,
      { ...summary, eligible: [] },
      resolveContext(release, scope, "fixture", item),
    ).next,
  ).toBeNull();
  expect(
    guide(
      item,
      summary,
      resolveContext(release, { ...scope, patch: "9.0" }, "fixture", item),
    ).next,
  ).toBeNull();
});

it("keeps tier limits and omen effects distinct from ordinary actions", () => {
  const rule = (name: string) => rules.find((r) => r.name === name)!;
  expect(rule("Perfect Orb of Augmentation").effect).toContain("70");
  expect(rule("Greater Regal Orb").effect).toContain("35");
  expect(rule("Omen of Sinistral Coronation").effect).toContain("prefix");
  expect(rule("Omen of Dextral Coronation").effect).toContain("suffix");
  const { item, summary } = inspect(route.fast);
  expect(
    guide(item, summary, resolveContext(release, scope, "fixture", item), true)
      .next,
  ).toBeNull();
});
