// 마중 자료구조 (DESIGN 13절, D-109~D-118): textbook data structures that the language gives,
// each a thin Kotlin class linked to the Kotlin standard library (D-112). 마중 compiles these
// sources with its own pipeline for the browser, and puts the ones a program uses into its Kotlin.
// They are ordinary 마중 files except that no level limits them: the learner's level does.

import stack from "./structures/Stack.kt" with { type: "text" };
import queue from "./structures/Queue.kt" with { type: "text" };
import grid from "./structures/Grid.kt" with { type: "text" };
import table from "./structures/Table.kt" with { type: "text" };
import counter from "./structures/Counter.kt" with { type: "text" };
import heap from "./structures/Heap.kt" with { type: "text" };

export type Structure = { name: string; file: string; source: string };

/** In the order they are written into a Kotlin file. */
export const STRUCTURES: Structure[] = [
  { name: "Stack", source: stack },
  { name: "Queue", source: queue },
  { name: "Grid", source: grid },
  { name: "Table", source: table },
  { name: "Counter", source: counter },
  { name: "Heap", source: heap },
].map(({ name, source }) => ({ name, file: structureFile(name), source }));

/** The file name a structure's spans carry, as errors and the step view show it (see inStructure). */
export function structureFile(name: string): string {
  return `마중/${name}.kt`;
}
