import { plans } from "./returnPlans";
import type { View } from "./actionPools";
self.onmessage = (event: MessageEvent<View>) =>
  self.postMessage(plans(event.data));
