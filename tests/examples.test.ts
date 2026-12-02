import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { compile, run } from "../src/compile.ts";
import { IMPLEMENTED_LEVEL, readLevel } from "../src/levels.ts";

// examples/ is the standard for output: CI runs every file with kotlinc and compares it with the
// "// 출력:" block. Here 마중 runs the ones it can already handle and compares with the same block,
// so the two agree (D-28).

const root = join(import.meta.dir, "..", "examples");

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return files(path);
    return /\.kts?$/.test(entry.name) ? [path] : [];
  });
}

/** The lines after `// 출력:`, without the leading `// `. */
function expectedOutput(source: string): string[] {
  const lines = source.split("\n");
  const marker = lines.indexOf("// 출력:");
  if (marker === -1) throw new Error("no // 출력: block");
  return lines
    .slice(marker + 1)
    .filter((line, index, all) => !(line === "" && index === all.length - 1))
    .map((line) => line.replace(/^\/\/ ?/, ""));
}

const all = files(root).sort();
const runnable = all.filter((file) => (readLevel(readFileSync(file, "utf8")) ?? Infinity) <= IMPLEMENTED_LEVEL);

describe("examples", () => {
  test("every example says its level at the top", () => {
    expect(all.filter((file) => readLevel(readFileSync(file, "utf8")) === null).map((file) => relative(root, file))).toEqual([]);
  });

  test("at least one example runs at the implemented level", () => {
    expect(runnable.length).toBeGreaterThan(0);
  });

  for (const file of runnable) {
    test(`${relative(root, file)} prints what Kotlin prints`, () => {
      const source = readFileSync(file, "utf8");
      const compiled = compile(source);
      expect(compiled.error).toBeNull();
      const result = run(compiled.js!);
      expect(result.error).toBeNull();
      expect(result.output).toEqual(expectedOutput(source));
    });

    // The step view runs the same program with trace on; recording must not change what it does.
    test(`${relative(root, file)} prints the same when its steps are recorded`, () => {
      const source = readFileSync(file, "utf8");
      const result = run(compile(source, { trace: true }).js!);
      expect(result.error).toBeNull();
      expect(result.output).toEqual(expectedOutput(source));
      expect(result.steps.length).toBeGreaterThan(1);
      const last = result.steps.at(-1)!;
      if (!result.truncated) {
        expect(last.line).toBeNull();
        expect(last.printed).toBe(result.output.length);
      }
    });
  }
});
