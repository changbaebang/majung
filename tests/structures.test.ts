import { expect, test } from "bun:test";
import { compile, run } from "../src/compile.ts";

// DESIGN 13절: 마중 structures are textbook data structures linked to the Kotlin standard library
// by thin classes (D-109~D-120). examples/structures/ runs them in 마중 and in kotlinc.

const go = (source: string) => {
  const compiled = compile(source);
  if (compiled.error) return { error: compiled.error.message, output: [] as string[] };
  const result = run(compiled.js!);
  return { error: result.error, output: result.output };
};
const errorOf = (source: string) => compile(source).error?.message;

test("a level 4 script uses Stack without fun main()", () => {
  const source = "// 레벨 4\nval s: Stack<Int> = Stack<Int>()\ns.push(1)\ns.push(2)\nprintln(s)\nprintln(s.pop())\n";
  expect(go(source)).toEqual({ error: null, output: ["[1, 2]", "2"] });
});

test("the Kotlin file puts the link classes after the opening comments, before the statements", () => {
  const source = "// 레벨 4\n// 스택\n\nval s: Stack<Int> = Stack<Int>()\nprintln(s)\n";
  const kotlin = compile(source).kotlin!;
  expect(kotlin.startsWith("// 레벨 4\n// 스택\n\n// 마중 Stack ↔ Kotlin ArrayDeque\n")).toBe(true);
  expect(kotlin).toContain("open fun push(x: T) { items.addLast(x) }");
  expect(kotlin.endsWith("}\n\nval s: Stack<Int> = Stack<Int>()\nprintln(s)\n")).toBe(true);
});

test("only the structures a program names go into its Kotlin file", () => {
  const kotlin = compile("// 레벨 4\nval q: Queue<Int> = Queue<Int>()\nprintln(q)\n").kotlin!;
  expect(kotlin).toContain("open class Queue<T>");
  expect(kotlin).not.toContain("open class Stack<T>");
});

test("a program that uses no structure is its own Kotlin file", () => {
  const source = "// 레벨 1\nprintln(1)\n";
  expect(compile(source).kotlin).toBe(source);
});

test("Heap's import goes to the top once, with the program's own", () => {
  const body = "fun main() {\n    val h = Heap<Int>()\n    h.push(2)\n    println(h.pop())\n}\n";
  for (const source of ["// 레벨 10\n" + body, "// 레벨 10\nimport java.util.PriorityQueue\n\n" + body]) {
    const kotlin = compile(source).kotlin!;
    expect(kotlin.split("\n").filter((line) => line.startsWith("import"))).toEqual(["import java.util.PriorityQueue"]);
    expect(kotlin.startsWith("// 레벨 10\n\nimport java.util.PriorityQueue\n\n// 마중 Heap ↔ Java PriorityQueue\n")).toBe(true);
    expect(go(source).output).toEqual(["2"]);
  }
});

test("a structure opens at its level (D-115)", () => {
  expect(errorOf("// 레벨 4\nval t: Table<String, Int> = Table<String, Int>()\n")).toBe(
    "2:8 check M-LEVEL-003: Table은(는) 레벨 8에서 배워요. 이 파일은 레벨 4이에요.",
  );
  expect(errorOf("// 레벨 9\nfun main() {\n    val h = Heap<Int>()\n}\n")).toBe("3:13 check M-LEVEL-003: Heap은(는) 레벨 10에서 배워요. 이 파일은 레벨 9이에요.");
});

test("a template of a structure comes at level 6, before generics (D-115)", () => {
  const source = "// 레벨 6\nclass Twice : Stack<Int>() {\n    override fun push(x: Int) {\n        super.push(x)\n        super.push(x)\n    }\n}\nfun main() {\n    val t = Twice()\n    t.push(3)\n    println(t)\n}\n";
  expect(go(source)).toEqual({ error: null, output: ["[3, 3]"] });
});

test("a class of the learner's own with a structure's name takes its place (D-119)", () => {
  const source = "// 레벨 5\nclass Stack {\n    fun push(x: Int) {\n        println(x * 10)\n    }\n}\nfun main() {\n    Stack().push(1)\n}\n";
  const compiled = compile(source);
  expect(compiled.kotlin).toBe(source);
  expect(run(compiled.js!).output).toEqual(["10"]);
});

test("printing a structure asks whether its elements print", () => {
  expect(errorOf("// 레벨 8\nclass P(val x: Int)\nfun main() {\n    val s = Stack<P>()\n    println(s)\n}\n")).toBe(
    "5:13 check M-TYPE-021: P은(는) 출력하는 모양이 정해져 있지 않아요. 클래스 안에 override fun toString(): String { ... }을 만들어 주세요(레벨 6).",
  );
});

test("Heap does not print (D-116)", () => {
  expect(errorOf("// 레벨 10\nfun main() {\n    val h = Heap<Int>()\n    println(h)\n}\n")).toBe(
    "4:13 check M-TYPE-021: Heap은(는) 안에 든 차례가 꺼내는 차례와 달라서 출력하지 않아요. pop()으로 하나씩 꺼내 출력해요.",
  );
});

test("Heap without an order needs values that have one", () => {
  expect(errorOf("// 레벨 10\nclass Task(val r: Int)\nfun main() {\n    val h = Heap<Task>()\n}\n")).toBe(
    "4:13 check M-TYPE-030: Task(클래스)은(는) 크기 순서가 없어서 무엇을 먼저 꺼낼지 몰라요. Heap<Task>(compareBy { ... })처럼 기준을 넣어요.",
  );
});

test("Heap takes an order from compareBy, its T from the place (D-118)", () => {
  const source = "// 레벨 10\nfun main() {\n    val h = Heap<Int>(compareBy { -it })\n    h.push(1)\n    h.push(3)\n    println(h.pop())\n}\n";
  expect(go(source).output).toEqual(["3"]);
});

test("only the structures write a parameter's default or MutableList(n) { }", () => {
  expect(errorOf("// 레벨 5\nclass A(val x: Int = 1)\nfun main() {\n}\n")).toBe("2:20 parse M-PARSE-015: 매개변수의 기본값(= ...)은 쓰지 않아요. 만들 때 값을 모두 넣어 주세요.");
  expect(errorOf("// 레벨 10\nfun main() {\n    val xs = MutableList(3) { 0 }\n}\n")).toBe(
    "3:14 check M-API-001: MutableList은(는) 마중 자료구조 안에서만 써요. 학생 코드에서는 쓰지 않아요.",
  );
});

test("popping an empty Stack is Kotlin's NoSuchElementException, inside the link class", () => {
  const source = "// 레벨 4\nval s: Stack<Int> = Stack<Int>()\ns.pop()\n";
  expect(go(source).error).toMatch(/^마중\/Stack\.kt 7:\d+ run NoSuchElementException: /);
});

// D-120: where a null from an empty Heap fails, as kotlinc 2.1 showed (examples/semantics/s11_structures.kt
// pins the cases that do not fail). An Int, Double, Char or Boolean fails as soon as it is used as one.
const emptyHeap = (body: string) => go(`// 레벨 10\nfun main() {\n    val ints = Heap<Int>()\n    val strs = Heap<String>()\n    println("start")\n    ${body}\n    println("end")\n}\n`);

test("a null Int from an empty Heap fails where it is used as an Int", () => {
  const heap = "run NullPointerException: 값이 null이에요. Heap이 비어 있지 않은지 먼저 확인해 보세요.";
  for (const body of ["println(ints.pop())", "val x = ints.pop()", "val x: Int = ints.pop()", 'println("${ints.pop()}")', "println(ints.pop() + 1)", "println(ints.pop() == 3)"]) {
    const result = emptyHeap(body);
    expect(result.output).toEqual(["start"]);
    expect(result.error).toEndWith(heap);
  }
});

test("a null String from an empty Heap is printed as null", () => {
  expect(emptyHeap("println(strs.top())\n    val s = strs.pop()\n    println(s)")).toEqual({ error: null, output: ["start", "null", "null", "end"] });
});

test("where Kotlin lets a null from Heap in unchecked, 마중 asks for a check", () => {
  const ask = (type: string) => `check M-NULL-003: 이 값은 Heap이 비어 있으면 null이에요. val x: ${type}? = ...처럼 받아 null인지 검사한 다음 넘겨요.`;
  expect(emptyHeap("val s: String = strs.pop()").error).toEndWith(ask("String"));
  expect(emptyHeap("val xs = mutableListOf<Int>()\n    xs.add(ints.pop())").error).toEndWith(ask("Int"));
  expect(emptyHeap("println(ints.pop() == null)").error).toBe("6:13 check M-NULL-005: Heap이 비었는지는 꺼낸 값을 null과 비교하지 말고 isEmpty()로 확인해요.");
});

// D-114: a learner writes 마중 structures; Kotlin's collections stay inside them.
test("Kotlin's collections are closed to a learner, with the structure to use instead", () => {
  expect(errorOf("// 레벨 4\nval d: ArrayDeque<Int> = ArrayDeque<Int>()\n")).toBe(
    "2:8 check M-API-002: ArrayDeque은(는) 마중 자료구조가 안에 품은 Kotlin 컬렉션이에요. 마중 자료구조 Stack이나 Queue를 써요.",
  );
  expect(errorOf("// 레벨 8\nfun main() {\n    val s = mutableSetOf(1)\n}\n")).toBe(
    "3:13 check M-API-002: mutableSetOf은(는) 마중 자료구조가 안에 품은 Kotlin 컬렉션이에요. 마중 자료구조 Table<K, Boolean>을 써요.",
  );
  expect(errorOf("// 레벨 8\nfun f(m: Map<String, Int>) {\n}\nfun main() {\n}\n")).toBe(
    "2:10 check M-API-002: Map은(는) 마중 자료구조가 안에 품은 Kotlin 컬렉션이에요. 마중 자료구조 Table이나 Counter를 써요.",
  );
  expect(errorOf("// 레벨 10\nimport java.util.PriorityQueue\nfun main() {\n    val q = PriorityQueue<Int>()\n}\n")).toBe(
    "4:13 check M-API-002: PriorityQueue은(는) 마중 자료구조가 안에 품은 Kotlin 컬렉션이에요. 마중 자료구조 Heap을 써요.",
  );
});

test("the semantics examples may use Kotlin's collections (D-122)", () => {
  const source = "// 레벨 8\nfun main() {\n    val m = mutableMapOf<String, Int>()\n    m[\"a\"] = 1\n    println(m)\n}\n";
  const compiled = compile(source, { collections: true });
  expect(compiled.error).toBeNull();
  expect(run(compiled.js!).output).toEqual(["{a=1}"]);
});
