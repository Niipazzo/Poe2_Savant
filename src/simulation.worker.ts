import { workerScope, type Scoped } from "./gameContext";
import { simulate, type SimulationRequest } from "./craftWorkflows";
self.onmessage = (event: MessageEvent<Scoped<SimulationRequest>>) => {
  let deadline: number | undefined;
  const { id, payload } = event.data;
  if (!workerScope(event.data.id, payload.config.view))
    throw Error("Stale worker scope");
  self.postMessage({
    id,
    payload: simulate(payload, () => {
      deadline ??= performance.now() + 350;
      return performance.now() >= deadline;
    }),
  });
};
