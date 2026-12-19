import { workerScope, type Scoped } from "./gameContext";
import { plans } from "./craftWorkflows";
import type { View } from "./actionPools";
self.onmessage = (event: MessageEvent<Scoped<View>>) => {
  if (!workerScope(event.data.id, event.data.payload))
    throw Error("Stale worker scope");
  self.postMessage({ id: event.data.id, payload: plans(event.data.payload) });
};
