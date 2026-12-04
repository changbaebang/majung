import { expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { drawer, examples } from "../scripts/build.ts";
import { compile, readLevel, withLevel } from "../src/compile.ts";

test("the playground lists the basics, 마중 structures, data structures and problems, not the semantics checks", async () => {
  const listed = await examples();
  const count = (folder: string) => readdirSync(join(import.meta.dir, "..", "examples", folder)).filter((f) => /\.kts?$/.test(f)).length;
  expect(listed.length).toBe(count("basics") + count("structures") + count("data-structures") + count("problems"));
  expect(listed.map((example) => example.group)).not.toContain("semantics");
  expect(listed[0]).toMatchObject({ name: "b01", title: "값과 출력", group: "기본 문법", level: 1 });
  expect(listed.find((example) => example.name === "p01")).toMatchObject({ title: "괄호 짝 맞추기", level: 8, drawer: true });
  expect(listed.find((example) => example.name === "d05")).toMatchObject({ drawer: false });
  expect(listed.find((example) => example.name === "m01")).toMatchObject({ title: "마중 자료구조 — 스택과 큐", group: "마중 자료구조", level: 4 });
});

test("every listed example compiles in the playground", async () => {
  for (const example of await examples()) {
    expect(compile(example.source, { drawer: example.drawer ? drawer() : [] }).error).toBeNull();
  }
});

test("choosing a level rewrites the level comment", () => {
  expect(withLevel("// 레벨 3: 함수\nval x: Int = 1\n", 5)).toBe("// 레벨 5: 함수\nval x: Int = 1\n");
  expect(withLevel("// 문제: 괄호\n// 레벨 5 · 스택\nfun main() {\n}\n", 9)).toBe("// 문제: 괄호\n// 레벨 9 · 스택\nfun main() {\n}\n");
  expect(withLevel("val x: Int = 1\n", 2)).toBe("// 레벨 2\nval x: Int = 1\n");
  expect(readLevel(withLevel("println(1)\n", 4))).toBe(4);
});
