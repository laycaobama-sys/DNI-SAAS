/** /precios: the same real product videos and leaning cards as the home page. */
import { initInside, initTilt } from "./inside";

for (const init of [initInside, initTilt]) {
  try {
    init();
  } catch (e) {
    console.warn("[precios] init failed", e);
  }
}
