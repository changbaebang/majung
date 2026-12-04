import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { compile } from "../src/compile.ts";

// ERRORS.md 1차 목록, one file for each case (D-100). "// 마중:" is the message 마중 gives;
// "// Kotlin:" is kotlinc's first error, checked against kotlinc by scripts/check-errors.sh (D-101),
// and 마중's "진짜 Kotlin에서는" must say the same. "(받아들임)": Kotlin takes the code, so 마중 says nothing of Kotlin.
const dir = join(import.meta.dir, "error-catalog");

for (const file of readdirSync(dir).sort()) {
  test(`error catalog: ${file}`, () => {
    const source = readFileSync(join(dir, file), "utf8");
    const line = (label: string) => new RegExp(`^// ${label}: (.*)$`, "m").exec(source)?.[1];
    const error = compile(source).error;
    expect(error?.message).toBe(line("마중")!);
    const kotlin = line("Kotlin")!;
    expect(error?.kotlin).toBe(kotlin === "(받아들임)" ? undefined : kotlin);
  });
}
