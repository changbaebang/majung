import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { compile, run } from "../src/compile.ts";
import { drawer } from "../scripts/build.ts";
import { IMPLEMENTED_LEVEL, readLevel } from "../src/levels.ts";

// examples/ is the standard for output: CI runs every file with kotlinc and compares it with the
// "// 출력:" block. Here 마중 runs the ones it can already handle and compares with the same block,
// so the two agree (D-28).

const root = join(import.meta.dir, "..", "examples");

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    // The drawer is not a program of its own; problems are compiled with it.
    if (entry.isDirectory()) return entry.name === "drawer" ? [] : files(path);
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

/** `// 마중: 아직` near the top: kotlinc checks it already, 마중 does not run it yet (D-106). */
const pending = (file: string) => /^\/\/ 마중: 아직/m.test(readFileSync(file, "utf8"));

/** Problems are compiled with the drawer, as scripts/check-examples.sh does for kotlinc (D-95). */
const drawerFor = (file: string) => (relative(root, file).startsWith("problems") ? drawer() : []);
const runnable = all.filter((file) => (readLevel(readFileSync(file, "utf8")) ?? Infinity) <= IMPLEMENTED_LEVEL);

describe("examples", () => {
  test("every example says its level at the top", () => {
    expect(all.filter((file) => readLevel(readFileSync(file, "utf8")) === null).map((file) => relative(root, file))).toEqual([]);
  });

  test("at least one example runs at the implemented level", () => {
    expect(runnable.length).toBeGreaterThan(0);
  });

  for (const file of runnable) {
    // D-106: an example pinned in kotlinc before 마중 can run it says so; bun test leaves it as a
    // to-do, and fails once 마중 runs it, so the mark comes off.
    if (pending(file)) {
      test.todo(`${relative(root, file)} (마중: 아직)`);
      test(`${relative(root, file)} is marked "마중: 아직" only while 마중 cannot run it`, () => {
        const source = readFileSync(file, "utf8");
        const compiled = compile(source, { drawer: drawerFor(file) });
        const result = compiled.js ? run(compiled.js) : null;
        const passes = !!result && result.error === null && JSON.stringify(result.output) === JSON.stringify(expectedOutput(source));
        expect(passes).toBe(false);
      });
      continue;
    }
    test(`${relative(root, file)} prints what Kotlin prints`, () => {
      const source = readFileSync(file, "utf8");
      const compiled = compile(source, { drawer: drawerFor(file) });
      expect(compiled.error).toBeNull();
      const result = run(compiled.js!);
      expect(result.error).toBeNull();
      expect(result.output).toEqual(expectedOutput(source));
    });

    // The step view runs the same program with trace on; recording must not change what it does.
    test(`${relative(root, file)} prints the same when its steps are recorded`, () => {
      const source = readFileSync(file, "utf8");
      const result = run(compile(source, { trace: true, drawer: drawerFor(file) }).js!);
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

// DESIGN 13절, D-98: a problem is solved with the learner's own data structure, made by inheriting
// from one in the drawer. The standard collections stay inside the drawer; a problem may still
// read its input from listOf and gather its answer in a list.
describe("problems use the drawer", () => {
  const drawerClasses = drawer().flatMap(({ source }) => [...source.matchAll(/^open class (\w+)/gm)].map((m) => m[1]!));
  const problems = all.filter((file) => file.includes(`${join("examples", "problems")}`));

  test("the drawer has the data structures of DESIGN 13절", () => {
    expect(drawerClasses.sort()).toEqual(["Counter", "Grid", "Queue", "Stack", "Table"]);
  });

  for (const file of problems) {
    test(`${relative(root, file)} inherits from the drawer and makes no collection of its own`, () => {
      const source = readFileSync(file, "utf8");
      const inherits = [...source.matchAll(/^class \w+(?:<[^>]*>)?(?:\([^)]*\))? : (\w+)</gm)].map((m) => m[1]!);
      expect(inherits.some((parent) => drawerClasses.includes(parent))).toBe(true);
      expect(source).not.toMatch(/ArrayDeque|mutableMapOf|mutableSetOf|PriorityQueue|MutableList<MutableList/);
    });
  }
});
