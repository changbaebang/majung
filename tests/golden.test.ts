import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { compile, run, STRUCTURES } from "../src/compile.ts";
import { formatTokens, lex } from "../src/lexer.ts";
import { formatAst, parse } from "../src/parser.ts";
import { check } from "../src/check.ts";
import { formatIr, lower } from "../src/lower.ts";
import { generate } from "../src/codegen.ts";
import { readLevel } from "../src/levels.ts";

// Each folder in tests/golden holds an input and what every stage makes of it.
// When a change is intended, rewrite them with UPDATE_GOLDEN=1 bun test and review the diff.

const goldenRoot = join(import.meta.dir, "golden");
const cases = readdirSync(goldenRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

function expectGolden(path: string, actual: string): void {
  if (process.env.UPDATE_GOLDEN === "1") writeFileSync(path, actual);
  expect(actual).toBe(readFileSync(path, "utf8"));
}

/** Walks any tree; a node is an object with a span, and it must lie inside its parent's. */
function expectNested(value: unknown, parent?: { start: number; end: number }): void {
  if (typeof value !== "object" || value === null) return;
  const span = (value as { span?: { start: number; end: number } }).span;
  if (span && parent) {
    expect(span.start).toBeGreaterThanOrEqual(parent.start);
    expect(span.end).toBeLessThanOrEqual(parent.end);
  }
  for (const [key, child] of Object.entries(value)) {
    if (key !== "span") expectNested(child, span ?? parent);
  }
}

const inputFile = (name: string) => {
  const kts = join(goldenRoot, name, "input.kts");
  return existsSync(kts) ? kts : join(goldenRoot, name, "input.kt");
};

/** The program part of the generated code, without the runtime every file carries. */
const programPart = (js: string) => js.slice(js.indexOf("(function () {"));

describe("golden examples", () => {
  test("there is at least one example", () => {
    expect(cases.length).toBeGreaterThan(0);
  });

  for (const name of cases) {
    const read = () => readFileSync(inputFile(name), "utf8");
    // The program's own stages. The 마중 structures it uses are compiled with it (DESIGN 13절):
    // their classes are in the IR and the JavaScript, with spans in their own files, and are left
    // out of ir.json, which shows the program's part.
    const stages = () => {
      const source = read();
      const compiled = compile(source);
      if (compiled.error) throw compiled.error;
      const ir = compiled.ir!;
      const own = { ...ir, body: ir.body.filter((node) => !node.span.file) };
      return { source, tokens: compiled.tokens!, ast: compiled.ast!, ir: own, whole: ir };
    };
    const file = (each: string) => join(goldenRoot, name, each);

    test(`${name}: tokens.txt`, () => expectGolden(file("tokens.txt"), formatTokens(stages().tokens)));

    test(`${name}: every token text is the source at its span`, () => {
      const { source, tokens } = stages();
      for (const token of tokens) expect(token.text).toBe(source.slice(token.span.start, token.span.end));
    });

    test(`${name}: CRLF gives the same kinds, lines and columns`, () => {
      const source = read();
      const position = ({ kind, span }: ReturnType<typeof lex>[number]) => [kind, span.line, span.column];
      expect(lex(source.replaceAll("\n", "\r\n")).map(position)).toEqual(lex(source).map(position));
    });

    test(`${name}: ast.json`, () => expectGolden(file("ast.json"), formatAst(stages().ast)));
    test(`${name}: every AST span lies inside its parent's span`, () => expectNested(stages().ast));
    test(`${name}: ir.json`, () => expectGolden(file("ir.json"), formatIr(stages().ir)));
    test(`${name}: every IR span lies inside its parent's span`, () => expectNested(stages().ir));
    test(`${name}: out.js`, () => expectGolden(file("out.js"), programPart(generate(stages().whole).js)));

    test(`${name}: stdout`, () => {
      const result = run(compile(read()).js!);
      expect(result.error).toBeNull();
      expectGolden(file("stdout.txt"), result.output.map((line) => `${line}\n`).join(""));
    });

    test(`${name}: the line map points from generated lines to source lines`, () => {
      const source = read();
      const { js, lineMap } = generate(stages().whole);
      expect(lineMap.length).toBeGreaterThan(0);
      for (const { jsLine, sourceLine, file } of lineMap) {
        expect(js.split("\n")[jsLine - 1]?.trim()).toBeTruthy();
        const lines = file ? STRUCTURES.find((structure) => structure.file === file)!.source : source;
        expect(lines.split("\n")[sourceLine - 1]?.trim()).toBeTruthy();
      }
    });
  }
});

describe("compile", () => {
  test("fills every stage of a correct program", () => {
    const result = compile("// 레벨 1\nval x: Int = 1\nprintln(x)\n");
    expect(result.error).toBeNull();
    expect(result.level).toBe(1);
    expect([result.tokens, result.ast, result.ir, result.js].every((stage) => stage !== null)).toBe(true);
    expect(result.lineMap.map((entry) => entry.sourceLine)).toEqual([2, 3]);
  });

  test.each([
    ["lex", "// 레벨 1\nval x: Int = @\n", []],
    ["parse", "// 레벨 1\nval = 3\n", ["tokens"]],
    ["check", "// 레벨 1\nprintln(y)\n", ["tokens", "ast"]],
  ] as const)("keeps the stages before a %s error", (stage, source, filled) => {
    const result = compile(source);
    expect(result.error?.stage).toBe(stage);
    expect((["tokens", "ast", "ir", "js"] as const).filter((key) => result[key] !== null)).toEqual([...filled]);
  });

  test("the level option wins over the comment", () => {
    expect(compile("// 레벨 3\nprintln(1)\n", { level: 1 }).error).toBeNull();
  });

  test("names JavaScript keeps for itself still work as Kotlin names", () => {
    const source = "// 레벨 1\nval let: Int = 1\nval Math: Int = 2\nval __mj: Int = 3\nprintln(let * Math + __mj)\n";
    expect(run(compile(source).js!).output).toEqual(["5"]);
  });

  test("print without a newline at the end still shows", () => {
    expect(run(compile('// 레벨 1\nprintln("a")\nprint("b")\n').js!).output).toEqual(["a", "b"]);
  });
});

describe("command line", () => {
  const repo = join(import.meta.dir, "..");
  const majung = (...args: string[]) => {
    const { exitCode, stdout, stderr } = Bun.spawnSync([process.execPath, "src/cli.ts", ...args], { cwd: repo });
    return { exitCode, stdout: stdout.toString(), stderr: stderr.toString() };
  };
  const withFile = (text: string, use: (file: string) => void) => {
    const folder = mkdtempSync(join(tmpdir(), "majung-"));
    try {
      const file = join(folder, "input.kts");
      writeFileSync(file, text);
      use(file);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  };
  const input = inputFile("level1-values");

  test("run prints what the program prints", () => {
    expect(majung("run", input)).toEqual({
      exitCode: 0,
      stdout: readFileSync(join(goldenRoot, "level1-values", "stdout.txt"), "utf8"),
      stderr: "",
    });
  });

  test("compile prints the generated JavaScript", () => {
    expect(programPart(majung("compile", input).stdout)).toBe(
      readFileSync(join(goldenRoot, "level1-values", "out.js"), "utf8"),
    );
  });

  test("dump prints the stages that succeeded, then the error", () => {
    withFile("// 레벨 1\nprintln(y)\n", (file) => {
      const result = majung("dump", file);
      expect(result.exitCode).toBe(1);
      expect(result.stdout).toStartWith('== tokens\n2:1 8-15 IDENT "println"\n');
      expect(result.stdout).toContain("== ast\n{");
      expect(result.stdout).not.toContain("== ir");
      expect(result.stderr).toStartWith("2:9 check M-NAME-001: ");
    });
  });

  test("a run time error ends with its message and no stack trace", () => {
    withFile("// 레벨 1\nval z: Int = 0\nprintln(1)\nprintln(5 % z)\n", (file) => {
      expect(majung("run", file)).toEqual({
        exitCode: 1,
        stdout: "1\n",
        stderr: "4:9 run ArithmeticException: 0으로 나눈 나머지는 구할 수 없어요.\n",
      });
    });
  });

  test("--level overrides the file", () => {
    withFile("println(1)\n", (file) => {
      expect(majung("run", file).stderr).toStartWith("1:1 level M-LEVEL-001: ");
      expect(majung("run", file, "--level", "1").stdout).toBe("1\n");
    });
  });

  test("a byte order mark at the start of a file is skipped", () => {
    withFile("﻿// 레벨 1\nprintln(1)\n", (file) => {
      expect(majung("run", file).stdout).toBe("1\n");
    });
  });

  test("a wrong command shows the usage", () => {
    expect(majung("go").exitCode).toBe(2);
  });
});
