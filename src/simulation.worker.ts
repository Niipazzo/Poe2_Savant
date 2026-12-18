import { expand, type Config, type State } from "./simulation";
self.onmessage = (
  event: MessageEvent<{ config: Config; state: State; action?: string }>,
) => {
  const { config, state, action } = event.data;
  self.postMessage(expand(config, state, action));
};
