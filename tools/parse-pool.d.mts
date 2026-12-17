import type { Pool } from "../src/pools";
export const files: string[];
export function parsePool(
  read: (file: string) => string,
): Pick<Pool, "bases" | "mods">;
