import type { Scoped } from "./gameContext";
import { plans } from "./returnPlans";
import type { View } from "./actionPools";
self.onmessage = (event: MessageEvent<Scoped<View>>) =>
  self.postMessage({ id: event.data.id, payload: plans(event.data.payload) });
