import { expand, type Config, type State } from "./simulation";
import { discover } from "./routes";
export { startTree } from "./simulation";
export { plans } from "./returnPlans";
export { rank as compareReturns } from "./returns";
export { rankNext } from "./nextCraft";

export type SimulationRequest = {
  config: Config;
  state: State;
  action?: string | undefined;
  remaining: number | null;
};
export function simulate(
  { config, state, action, remaining }: SimulationRequest,
  cancelled?: () => boolean,
) {
  const page = expand(config, state, action);
  const routes = discover(config, state, remaining, cancelled);
  return { ...page, routes };
}
