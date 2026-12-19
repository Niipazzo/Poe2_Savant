// Import before any domain modules that construct release-specific catalogues.
import { join } from "node:path";
import { installRelease } from "./release";
import { resolveRelease } from "./releaseStore";
if (!process.env.LOCALAPPDATA)
  throw Error("Local application data unavailable");
installRelease(resolveRelease(join(process.env.LOCALAPPDATA, "PoE2Savant")));
