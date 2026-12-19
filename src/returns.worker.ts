import type { Scoped } from "./gameContext";
import { plans } from "./craftWorkflows";
import type { View } from "./actionPools";
self.onmessage = (event: MessageEvent<Scoped<View>>) =>
  self.postMessage({ id: event.data.id, payload: plans(event.data.payload) });
