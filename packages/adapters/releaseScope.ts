import type { Request } from "../framework";
import { selection } from "../../src/release";
import { loadKnowledge } from "../../src/knowledgeStore";
import { openStorage } from "../../src/storage";
import { join } from "node:path";
export function permits(op: Request["op"]) {
  const needs: Partial<Record<Request["op"], string[]>> = {
    inspect: ["inspection"],
    step: ["inspection", "crafting"],
    session: ["inspection", "crafting"],
    record: ["inspection", "market"],
    quote: ["market"],
    rates: ["market"],
    refresh: ["market"],
    league: ["market"],
    favourite: ["market"],
    capture: ["market"],
    reference: ["market"],
    profile: ["market"],
    buildProfile: ["builds"],
    valuation: ["market"],
  };
  return (needs[op] ?? []).every(
    (k) => !selection.blocked && selection.capabilities.includes(k),
  );
}
export function scopedKnowledge(...args: Parameters<typeof loadKnowledge>) {
  const knowledge = loadKnowledge(...args);
  if (!selection.capabilities.includes("builds")) knowledge.builds = [];
  if (!selection.capabilities.includes("crafting")) {
    knowledge.actions = [];
    knowledge.recipes = [];
    knowledge.strategies = [];
    knowledge.strategy = null;
  }
  return knowledge;
}
export async function evidenceStore(
  home: string,
  workerRoot: string,
  revision: string,
) {
  return openStorage(
    join(home, "knowledge.sqlite"),
    join(workerRoot, "storage-worker.js"),
    revision,
  );
}
