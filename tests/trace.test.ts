import { expect, test } from "bun:test";
import { compile, run, STEP_LIMIT, type Card, type Step } from "../src/compile.ts";

const steps = (source: string) => run(compile(source, { trace: true }).js!);
const card = (step: Step, id: number) => step.cards.find((c) => c.id === id)!;

test("each statement is a step, with the variables in sight typed as Kotlin shows them", () => {
  const result = steps("// 레벨 1\nval a: Int = 1\nval b: Double = 2.0\nval s: String = \"가\"\nprintln(a)\n");
  expect(result.steps.map((step) => step.line)).toEqual([2, 3, 4, 5, null]);
  const last = result.steps.at(-1)!;
  expect(last.frames).toEqual([
    {
      name: "프로그램",
      vars: [
        { name: "a", type: "Int", value: { text: "1" } },
        { name: "b", type: "Double", value: { text: "2.0" } },
        { name: "s", type: "String", value: { text: '"가"' } },
      ],
    },
  ]);
  expect(last.printed).toBe(1);
});

test("a call is a frame of its own, with its parameters", () => {
  const result = steps("// 레벨 3\nfun twice(x: Int): Int {\n    return x * 2\n}\nval y: Int = twice(4)\n");
  const inside = result.steps.find((step) => step.line === 3)!;
  expect(inside.frames.map((frame) => frame.name)).toEqual(["프로그램", "twice"]);
  expect(inside.frames[1]!.vars).toEqual([{ name: "x", type: "Int", value: { text: "4" } }]);
});

test("objects keep their id from step to step, and links between nodes are marked", () => {
  const source =
    "// 레벨 9\nclass Node(val value: Int, var next: Node?)\nfun main() {\n    val a = Node(1, null)\n    a.next = Node(2, null)\n    println(a.value)\n}\n";
  const result = steps(source);
  const [before, after] = [result.steps.find((s) => s.line === 5)!, result.steps.find((s) => s.line === 6)!];
  const id = (before.frames[1]!.vars[0]!.value as { ref: number }).ref;
  expect((after.frames[1]!.vars[0]!.value as { ref: number }).ref).toBe(id);
  expect(card(before, id).fields).toEqual([
    { name: "value", value: { text: "1" }, link: false },
    { name: "next", value: { text: "null" }, link: true },
  ]);
  const next = card(after, id).fields![1]!.value as { ref: number };
  expect(card(after, next.ref)).toMatchObject({ kind: "object", type: "Node" } satisfies Partial<Card>);
});

// Kotlin's collections are drawn as what they are; 마중 structures hold them (D-114), and the
// semantics examples write them directly (D-122).
test("lists, deques, sets and maps are drawn by their type", () => {
  const source = [
    "// 레벨 8",
    "fun main() {",
    "    val xs = mutableListOf(1, 2)",
    "    val d = ArrayDeque<Double>()",
    "    d.addLast(1.5)",
    "    val s = mutableSetOf('a')",
    "    val m = mutableMapOf<String, Int>()",
    '    m["k"] = 3',
    "    println(xs)",
    "}",
    "",
  ].join("\n");
  const last = run(compile(source, { trace: true, collections: true }).js!).steps.find((step) => step.line === 9)!;
  const kinds = last.frames[1]!.vars.map(({ value }) => {
    const c = card(last, (value as { ref: number }).ref);
    return [c.kind, c.type, JSON.stringify(c.items ?? c.entries)];
  });
  expect(kinds).toEqual([
    ["list", "MutableList<Int>", '[{"text":"1"},{"text":"2"}]'],
    ["deque", "ArrayDeque<Double>", '[{"text":"1.5"}]'],
    ["set", "MutableSet<Char>", `[{"text":"'a'"}]`],
    ["map", "MutableMap<String, Int>", '[[{"text":"\\"k\\""},{"text":"3"}]]'],
  ]);
});

test("a 마중 structure is an object holding its Kotlin collection, and its steps say its file", () => {
  const source = "// 레벨 4\nval s: Stack<Int> = Stack<Int>()\ns.push(7)\nprintln(s)\n";
  const result = steps(source);
  const inside = result.steps.filter((step) => step.file === "마중/Stack.kt");
  // push, then toString for println.
  expect(inside.map((step) => step.line)).toEqual([6, 11]);
  const last = result.steps.at(-1)!;
  const stack = card(last, (last.frames[0]!.vars[0]!.value as { ref: number }).ref);
  expect(stack).toMatchObject({ kind: "object", type: "Stack<Int>", structure: "Stack" });
  // T in the link class's field is what the variable's type says.
  const items = card(last, (stack.fields![0]!.value as { ref: number }).ref);
  expect(items).toMatchObject({ kind: "deque", type: "ArrayDeque<Int>", items: [{ text: "7" }] });
});

test("a class that inherits a structure is drawn as that structure, its T from the parent type", () => {
  const source = [
    "// 레벨 6",
    "class Prices : Queue<Double>() {",
    "    var count = 0",
    "}",
    "fun main() {",
    "    val p = Prices()",
    "    p.enqueue(1.0)",
    "    println(p)",
    "}",
    "",
  ].join("\n");
  const at = steps(source).steps.find((step) => step.line === 8)!;
  const prices = card(at, (at.frames[1]!.vars[0]!.value as { ref: number }).ref);
  expect(prices).toMatchObject({ type: "Prices", structure: "Queue" });
  expect(prices.fields!.map((field) => field.name)).toEqual(["items", "count"]);
  const items = card(at, (prices.fields![0]!.value as { ref: number }).ref);
  expect(items).toMatchObject({ type: "ArrayDeque<Double>", items: [{ text: "1.0" }] });
});

test("a lambda's steps see its parameter and the variables around it", () => {
  const source = "// 레벨 10\nfun main() {\n    var total = 0\n    listOf(1, 2).forEach {\n        total += it\n    }\n}\n";
  const inside = steps(source).steps.filter((step) => step.line === 5);
  expect(inside.map((step) => step.frames[1]!.vars.map((v) => `${v.name}=${"text" in v.value ? v.value.text : "#"}`))).toEqual([
    ["total=0", "it=1"],
    ["total=1", "it=2"],
  ]);
});

test("a run error keeps the steps up to it", () => {
  const result = steps("// 레벨 4\nval xs: MutableList<Int> = mutableListOf()\nprintln(xs[0])\n");
  expect(result.error).toContain("IndexOutOfBoundsException");
  expect(result.steps.at(-1)!.line).toBe(3);
});

test("a long run keeps the first steps and still prints everything", () => {
  const result = steps("// 레벨 2\nvar n: Int = 0\nwhile (n < 30000) {\n    n += 1\n}\nprintln(n)\n");
  expect(result.steps.length).toBe(STEP_LIMIT);
  expect(result.truncated).toBe(true);
  expect(result.output).toEqual(["30000"]);
});

test("without trace nothing is recorded", () => {
  const result = run(compile("// 레벨 1\nprintln(1)\n").js!);
  expect(result).toMatchObject({ output: ["1"], steps: [], truncated: false });
});
