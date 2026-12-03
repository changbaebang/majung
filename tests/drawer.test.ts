import { expect, test } from "bun:test";
import { drawer } from "../scripts/build.ts";
import { compile, run } from "../src/compile.ts";

// DESIGN 13절: problems are compiled with the drawer as one Kotlin program (D-95).

const LEVEL_8 = "// 레벨 8\n";
const file = (name: string, source: string) => ({ name, source });

test("a class from the drawer can be inherited and used", () => {
  const source = LEVEL_8 + "class Plates : Stack<Int>() {\n    fun twice(x: Int) {\n        push(x)\n        push(x)\n    }\n}\nfun main() {\n    val p = Plates()\n    p.twice(3)\n    println(p.size())\n}\n";
  expect(run(compile(source, { drawer: drawer() }).js!).output).toEqual(["2"]);
});

test("an error in a drawer file says which file", () => {
  const broken = file("Broken.kt", LEVEL_8 + "open class Broken {\n    fun f(): Int {\n        return \"a\"\n    }\n}\n");
  expect(compile(LEVEL_8 + "fun main() {\n}\n", { drawer: [broken] }).error?.message).toBe(
    "Broken.kt 4:16 check M-TYPE-011: 이 함수는 Int(정수)을(를) 돌려줘야 하는데 String(문자열)이(가) 왔어요.",
  );
});

test("a run error inside a drawer class says which file", () => {
  const source = LEVEL_8 + "fun main() {\n    val s = Stack<Int>()\n    s.pop()\n}\n";
  expect(run(compile(source, { drawer: drawer() }).js!).error).toMatch(/^Stack\.kt 15:16 run NoSuchElementException: /);
});

test("the steps inside a drawer class say which file they are in", () => {
  const source = LEVEL_8 + "fun main() {\n    val s = Stack<Int>()\n    s.push(1)\n}\n";
  const steps = run(compile(source, { drawer: drawer(), trace: true }).js!).steps;
  expect(steps.filter((step) => step.file === "Stack.kt").map((step) => step.line)).toEqual([11]);
  expect(steps.filter((step) => !step.file).map((step) => step.line)).toEqual([3, 4, null]);
});

test("a drawer file above the source's level stays out", () => {
  const result = compile("// 레벨 6\nfun main() {\n    println(1)\n}\n", { drawer: drawer() });
  expect(result.error).toBeNull();
  expect(result.js).not.toContain("class Stack");
});

test("a drawer file says its level and has no import", () => {
  expect(compile(LEVEL_8 + "fun main() {\n}\n", { drawer: [file("A.kt", "open class A\n")] }).error?.message).toBe(
    "A.kt 1:1 level M-LEVEL-001: 서랍의 A.kt 맨 위 주석에 레벨을 적어 주세요. 예: // 레벨 8",
  );
  const imports = file("A.kt", "// 레벨 8\nimport java.util.PriorityQueue\nopen class A\n");
  expect(compile("// 레벨 10\nfun main() {\n}\n", { drawer: [imports] }).error?.message).toBe(
    "A.kt 2:1 parse M-IMPORT-003: 서랍 파일에는 import를 쓰지 않아요. import는 문제 파일 맨 위에 써요.",
  );
});

test("a name that both the drawer and the source declare is an error, as in Kotlin", () => {
  expect(compile(LEVEL_8 + "class Stack\nfun main() {\n}\n", { drawer: drawer() }).error?.code).toBe("M-NAME-002");
});

// D-103: a type parameter may be a map's key or a set's element; what it stands for must be a key type.
test("a type that cannot be a key is caught where it is given to the key parameter", () => {
  const cases: [string, string][] = [
    ["fun main() {\n    val t = Table<List<Int>, Int>()\n}\n", "3:13"],
    ["class Bag : Counter<List<Int>>()\nfun main() {\n}\n", "2:13"],
    ["fun main() {\n    val c: Counter<MutableSet<Int>> = Counter()\n}\n", "3:12"],
    ["fun <T> once(x: T): Set<T> {\n    return mutableSetOf(x)\n}\nfun main() {\n    println(once(listOf(1)))\n}\n", "6:13"],
  ];
  for (const [source, at] of cases) {
    const error = compile(LEVEL_8 + source, { drawer: drawer() }).error;
    expect(error?.code).toBe("M-TYPE-025");
    expect(error?.message.startsWith(`${at} `)).toBe(true);
  }
  expect(compile(LEVEL_8 + "fun main() {\n    val c = Counter<String>()\n    c.add(\"a\")\n}\n", { drawer: drawer() }).error).toBeNull();
});
