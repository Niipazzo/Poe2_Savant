import { it, expect } from "vitest";
import { parseItem } from "../packages/framework";
import { route } from "./item-samples";
it("parses copied equipment through the offline package", () => {
  expect(parseItem(route.pair).status).toBe("Item");
});
