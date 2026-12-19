import { createRoot } from "react-dom/client";
import type { Client } from "../../../packages/framework";
declare global {
  interface Window {
    studio: Client;
  }
}
createRoot(document.getElementById("root")!).render(<main>Savant</main>);
