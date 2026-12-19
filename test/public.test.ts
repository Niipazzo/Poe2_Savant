import { it, expect } from "vitest";
import { parseItem } from "../packages/framework";
import { route } from "./item-samples";
it("parses copied equipment through the offline package", () => {
  expect(parseItem(route.pair).status).toBe("Item");
});

import { decodeRequest } from "../packages/framework";
it("accepts only versioned bounded desktop commands", () => {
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
