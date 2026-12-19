import { startTree, choices, expand, type Config } from "../src/simulation";
export function replaySimulation(
  view: Config["view"],
  prices: Config["prices"],
) {
  const config = {
    view,
    prices,
    goal: "IncreasedLife",
    floor: 1,
    uncertain: [],
    limit: 100,
  };
  const state = startTree(config);
  const action = choices(config, state).find(
    (a) => a.program?.id === "action:dawn",
  );
  if (!action) return null;
  const page = expand(config, state, action.id);
  return {
    cost: action.cost,
    reason: page.reason,
    branches: page.branches.map((b) => [
      b.result,
      b.state.mass,
      b.state.stop,
      b.state.rarity,
    ]),
  };
}
