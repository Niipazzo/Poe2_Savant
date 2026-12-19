import type { Scoped } from "./gameContext";
import { expand, type Config, type State } from "./simulation";
import { discover } from "./routes";
self.onmessage = (
  event: MessageEvent<
    Scoped<{
      config: Config;
      state: State;
      action?: string;
      remaining: number | null;
    }>
  >,
) => {
  const { config, state, action, remaining } = event.data.payload;
  const page = expand(config, state, action);
  const deadline = performance.now() + 350;
  const routes = discover(
    config,
    state,
    remaining,
    () => performance.now() >= deadline,
  );
  self.postMessage({ id: event.data.id, payload: { ...page, routes } });
};
