import { release } from "../src/gameContext";
import type { Entity } from "../src/knowledge";
const base = {
  league: release.league,
  patch: release.patch,
  gameBuild: release.build,
  requires: [],
  evidence: {
    verified: true,
    checked: "2026-12-19",
    source: "https://example.org/fixture",
  },
};
export function buildSamples() {
  return structuredClone([
    {
      ...base,
      kind: "interaction",
      id: "interaction:echo",
      name: "Echo",
      valid: true,
    },
    {
      ...base,
      kind: "archetype",
      id: "archetype:runner",
      name: "Runner",
      interactions: [],
      slots: [
        {
          category: "Boots",
          tags: ["boots"],
          minimumLevel: 60,
          preferences: [
            {
              all: [
                { group: "MovementVelocity", minimum: 30 },
                { group: "FireResistance" },
              ],
              weight: 8,
            },
            {
              all: [
                { group: "MovementVelocity", minimum: 30 },
                { group: "IncreasedLife", minimum: 80 },
              ],
              weight: 4,
            },
          ],
        },
      ],
    },
    {
      ...base,
      kind: "build",
      id: "build:echo",
      name: "Echo runner",
      archetype: "archetype:runner",
      interactions: ["interaction:echo"],
      viability: { state: "active" },
      popularity: 0.9,
    },
    {
      ...base,
      kind: "build",
      id: "build:plain",
      name: "Plain runner",
      archetype: "archetype:runner",
      interactions: [],
      viability: { state: "nerfed", factor: 0.25 },
    },
  ] satisfies Entity[]);
}
