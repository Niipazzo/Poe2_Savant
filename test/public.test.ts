import { it, expect } from "vitest";
import { parseItem } from "../packages/framework";
import { route } from "./item-samples";
it("parses copied equipment through the offline package", () => {
  expect(parseItem(route.pair).status).toBe("Item");
});

import { decodeRequest } from "../packages/framework";
it("accepts only versioned bounded desktop commands", () => {
  expect(
    decodeRequest({ version: 1, op: "open", page: "workbench" }),
  ).toBeNull();
  const input = { version: 1, op: "inspect", text: route.pair };
  expect(decodeRequest(input)?.op).toBe("inspect");
  for (const bad of [
    { version: 2 },
    { op: "raw" },
    { text: "" },
    { text: "x".repeat(64001) },
    { extra: true },
  ])
    expect(decodeRequest({ ...input, ...bad })).toBeNull();
});

import { policyState, changePolicy } from "../packages/framework";
import { openPreferences } from "../src/preferences";
it("requires explicit units on a clean catalogue and preserves retired amounts", () => {
  const db = openPreferences(":memory:");
  try {
    const units = [{ id: "A", label: "Token" }];
    const state = policyState(db.profiles(), units, "");
    expect(state.unresolved).toBe(true);
    for (const o of state.options) {
      const next = changePolicy(
        db.profiles(),
        {
          version: 1,
          op: "profile",
          profile: o.profile,
          limits: o.values,
          token: 1,
          account: "A",
          display: "A",
        },
        units,
      );
      db.savePolicy(next, "A", "A");
      expect(db.marketScope()).toMatchObject({ accounting: "A", display: "A" });
      expect(policyState(db.profiles(), units, "", "A").unresolved).toBe(false);
      expect(policyState(db.profiles(), [], "", "A").unresolved).toBe(true);
      expect(db.profiles().units?.[o.profile]?.trade).toBe("A");
    }
  } finally {
    db.close();
  }
});

import { unsupportedEffect } from "../src/knowledgeStore";
it("identifies unsupported capabilities without effect payloads", () => {
  expect(
    unsupportedEffect([
      {
        kind: "action",
        id: "action:synthetic",
        effects: [{ op: "future", version: 88, value: "private" }],
      } as never,
    ]),
  ).toBe(
    "action:synthetic requires unsupported effect future version 88. Install a compatible client or restore a reviewed package.",
  );
});
