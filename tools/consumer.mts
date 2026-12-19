import { openClient, type Reply, type Request } from "@savant/runtime";
export async function inspect(root: string, text: string): Promise<Reply> {
  const api = await openClient({ root });
  const request: Request = { version: 1, op: "inspect", text };
  try {
    return await api.request(request);
  } finally {
    await api.close();
  }
}

import {
  convert,
  simulate,
  simulateDetailed,
  patchSession,
  localPatchSource,
  evaluateBuilds,
  valueMarket,
  exchange,
  type Snapshot,
  type QuoteInput,
} from "@savant/runtime";
export const publicOperations = {
  convert,
  simulate,
  simulateDetailed,
  patchSession,
  localPatchSource,
  evaluateBuilds,
  valueMarket,
  exchange,
};
export function independentQuote(input: QuoteInput, snapshot: Snapshot) {
  return convert(input, snapshot).amount;
}
