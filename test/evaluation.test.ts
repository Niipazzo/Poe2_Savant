import { release, resolveContext } from "../src/gameContext";
import { it, expect } from "vitest";
import { confidence, evaluate, metrics, assess } from "../src/evaluation";
import { presets } from "../src/financial";
import { parseItem } from "../src/parser";
import { analyse } from "../src/catalogue";
import { catalogue } from "../src/definitions";
import { guide } from "../src/strategies";
import { route } from "./item-samples";
const policy = presets.Balanced;
it("includes exact decimal thresholds and excludes break-even losses", () => {
  const p = {
    name: "sample",
    cost: 0.1,
    outcomes: [{ chance: 1, value: 50.3 }],
  };
  expect(evaluate(20.2, [p], policy).verdict).toBe("Craft");
  expect(
    metrics(0.2, { ...p, outcomes: [{ chance: 1, value: 0.3 }] }),
  ).toMatchObject({ loss: 0, profit: 0 });
});
it("withholds financial advice for unclassified implicit modifiers", () => {
  const boots = inspect(
    route.hit + "\n--------\n{ Implicit Modifier }\n+42 to Mystery",
  );
  expect(boots.unresolved).toBe(true);
  expect(
    assess(boots, policy, { "As-is": 1, Checked: 1 }, {}, "0.5.5").verdict,
  ).toBe("Manual Review");
});
const path = {
  name: "Regal",
  cost: 10,
  outcomes: [
    { chance: 0.8, value: 120 },
    { chance: 0.2, value: 10 },
  ],
};
it("charges for failed rolls and the sale forgone", () => {
  expect(metrics(40, path)).toEqual({
    trade: 40,
    profit: 48,
    roi: 480,
    investment: 10,
    loss: 20,
  });
  expect(evaluate(40, [path], policy).verdict).toBe("Craft");
  expect(evaluate(40, [path], presets.Conservative).verdict).toBe("Sell");
  expect(
    metrics(40, { ...path, outcomes: [{ chance: 1, value: 50 }] })?.loss,
  ).toBe(0);
});
it("distinguishes confirmed terminal items from missing paths", () => {
  expect(evaluate(19, [], policy).verdict).toBe("Vendor");
  expect(evaluate(20, [], policy).verdict).toBe("Sell");
  for (const paths of [
    null,
    [{ ...path, cost: 0 }],
    [{ ...path, outcomes: [] }],
    [{ ...path, outcomes: [{ chance: 0.99, value: 1 }] }],
    [{ ...path, outcomes: [{ chance: 1, value: NaN }] }],
  ])
    expect(evaluate(1, paths, policy).verdict).toBe("Manual Review");
  expect(evaluate(null, [], policy).verdict).toBe("Manual Review");
});
it("compares eligible orb variants without hardcoding tier preference", () => {
  const variants = ["Standard", "Greater", "Perfect"].map((name, i) => ({
    ...path,
    name,
    cost: 10 + i,
  }));
  expect(evaluate(40, variants, policy).reason).toContain("Standard");
  variants[2]!.cost = 2;
  expect(evaluate(40, variants, policy).reason).toContain("Perfect");
  for (const override of [
    { investment: 9 },
    { profit: 49 },
    { roi: 481 },
    { loss: 19 },
  ])
    expect(evaluate(40, [path], { ...policy, ...override }).verdict).toBe(
      "Sell",
    );
});
function inspect(text: string) {
  const item = parseItem(text);
  if (item.status !== "Item") throw Error();
  return guide(
    item,
    analyse(item, catalogue),
    resolveContext(release, release, "fixture", item),
  );
}
it("never revives retired guaranteed life odds from historical inputs", () => {
  const boots = inspect(route.pair);
  const costs = { "Essence of the Body": 5, "Greater Essence of the Body": 40 };
  const values = {
    "As-is": 40,
    BodyLow: 100,
    BodyHigh: 105,
    GreaterLow: 120,
    GreaterHigh: 125,
  };
  const read = (v = values, c = costs, g = boots) =>
    assess(g, policy, v, c, "0.5.5");
  expect(read().verdict).toBe("Manual Review");
  expect(assess(boots, policy, values, costs, "1.0").verdict).toBe(
    "Manual Review",
  );
  expect(read({ ...values, GreaterHigh: 160 }).verdict).toBe("Manual Review");
  expect(read({ ...values, BodyLow: 110 }).verdict).toBe("Manual Review");
  expect(read(values, costs, inspect(route.start)).verdict).toBe(
    "Manual Review",
  );
  expect(assess(boots, policy, values, {}, "0.5.5").verdict).toBe(
    "Manual Review",
  );
  expect(assess(boots, policy, values, costs, "9.0").verdict).toBe(
    "Manual Review",
  );
});

it("distinguishes provisional evidence from a current supported verdict", () => {
  const estimate = { price: 20, currency: "Ex", at: 1 };
  const decision = { verdict: "Sell", reason: "threshold met" } as const;
  expect(confidence({ decision, estimate, staleAt: 100 }, 50)).toBe(
    "Supported",
  );
  expect(confidence({ decision, estimate, staleAt: 100 }, 100)).toBe("Low");
  expect(
    confidence(
      {
        decision: { verdict: "Manual Review", reason: "missing evidence" },
        estimate,
        staleAt: 100,
      },
      50,
    ),
  ).toBe("Low");
});
import { trail } from "./item-samples";
it("explains filled slots and missing scope on socketed Empyrean Trail", () => {
  const g = inspect(
    trail.replace(
      "Item Level: 81",
      "Sockets: S\n--------\nItem Level: 81\n--------\n+18% to Fire Resistance (rune)",
    ),
  );
  const result = assess(g, policy, {}, {}, "");
  expect(result.verdict).toBe("Manual Review");
  expect(result.reason).toMatch(/six affixes.*desecrated/i);
  expect(result.reason).toMatch(/patch/i);
  expect(assess(g, policy, {}, {}, "1.0").reason).not.toMatch(
    /unidentified|patch/i,
  );
});
