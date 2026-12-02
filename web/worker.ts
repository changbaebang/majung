// Runs a compiled program away from the page, so that a loop that never ends cannot freeze it
// (D-86). The page stops this worker when time runs out. Imports only src/compile.ts (AGENTS.md).
import { run } from "../src/compile.ts";

self.onmessage = (event: MessageEvent<string>) => {
  self.postMessage(run(event.data));
};
