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
