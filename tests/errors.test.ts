import { expect, test } from "bun:test";
import { compile as compileSource, run, type CompileOptions } from "../src/compile.ts";

// Wrong programs and the error a learner gets: position, stage, code and the Korean message.
// The "// 레벨 1" line is added in front, so line 1 of each source here is line 2 of the file.

// Errors in code that uses Kotlin's collections, which only 마중 structures' sources and the semantics
// examples write (D-114, D-122): such a source is compiled as they are. tests/structures.test.ts has
// what a learner gets for writing one.
const KOTLIN_COLLECTIONS = /ArrayDeque|mutableMapOf|mutableSetOf|PriorityQueue|\b(Mutable)?(Set|Map)</;
const compile = (source: string, options: CompileOptions = {}) =>
  compileSource(source, KOTLIN_COLLECTIONS.test(source) ? { collections: true, ...options } : options);

const LEVEL_1 = "// 레벨 1\n";

const compileErrors: [string, string, string][] = [
  // level (D-17)
  ["no level at the top", "println(1)\n", "1:1 level M-LEVEL-001: 파일 맨 위 주석에 레벨을 적어 주세요. 예: // 레벨 1"],
  // lex
  ["a character Kotlin does not use", "val x: Int = @\n", '2:14 lex M-LEX-001: "@"은(는) 마중에서 쓰지 않는 글자예요.'],
  ["a string that does not close", 'val s: String = "abc\n', '2:17 lex M-LEX-002: 문자열이 닫히지 않았어요. 같은 줄에서 " 로 닫아 주세요.'],
  ["an escape Kotlin has but 마중 does not", 'println("\\u0041")\n', '2:10 lex M-LEX-003: "u" 앞의 \\ 는 쓸 수 없어요. \\n, \\t, \\\\, \\\', \\", \\$ 만 써요.'],
  ["a number with an underscore", "val n: Int = 1_000\n", '2:14 lex M-LEX-004: "1_000" 같은 숫자 모양은 쓰지 않아요. 12나 1.5처럼 써 주세요.'],
  ["a Long literal", "val n: Int = 10L\n", '2:14 lex M-LEX-004: "10L" 같은 숫자 모양은 쓰지 않아요. 12나 1.5처럼 써 주세요.'],
  ["an Int that is too big", "val n: Int = 2147483648\n", "2:14 lex M-LEX-005: Int에는 2147483647까지만 담을 수 있어요."],
  ["a Korean name", "val 점수: Int = 1\n", "2:5 lex M-LEX-006: 이름에는 영어 글자, 숫자, _만 쓸 수 있어요. 한글은 문자열(\"...\")과 주석 안에만 써요."],
  ["a semicolon", "val n: Int = 1; println(n)\n", "2:15 lex M-LEX-007: 마중에서는 세미콜론(;)을 쓰지 않아요. 문장마다 줄을 바꿔 주세요."],
  ["a block comment that does not close", "/* 설명\nprintln(1)\n", "2:1 lex M-LEX-008: /* 로 연 주석이 닫히지 않았어요. */ 로 닫아 주세요."],
  ["two letters in a Char", "val c: Char = 'ab'\n", "2:15 lex M-LEX-009: 문자는 'a'처럼 따옴표 안에 한 글자를 써요. 여러 글자는 \"...\" 문자열로 써 주세요."],
  ["a raw string", 'val s: String = """a"""\n', '2:17 lex M-LEX-010: """ 로 쓰는 문자열은 쓰지 않아요. "..." 와 \\n 을 써 주세요.'],
  // parse
  ["a declaration without a name", "val = 3\n", '2:5 parse M-PARSE-001: 변수 이름이(가) 와야 하는데 "="이(가) 있어요.'],
  ["two statements on one line", "println(1) println(2)\n", '2:12 parse M-PARSE-001: 줄 끝이(가) 와야 하는데 "println"이(가) 있어요.'],
  ["a keyword of a later level", "val x: Int = null\n", "2:14 check M-LEVEL-003: null은(는) 레벨 9에서 배워요. 이 파일은 레벨 1이에요."],
  ["a class before level 5", "class A\n", "2:1 check M-LEVEL-003: class은(는) 레벨 5에서 배워요. 이 파일은 레벨 1이에요."],
  ["a function before level 3", "fun f() {\n}\n", "2:1 check M-LEVEL-003: fun은(는) 레벨 3에서 배워요. 이 파일은 레벨 1이에요."],
  ["++", "var n: Int = 1\nn++\n", "3:2 parse M-PARSE-003: ++는 쓰지 않아요. x += 1처럼 써 주세요."],
  ["an empty ${}", 'println("${}")\n', "2:10 parse M-PARSE-001: ${ } 안에 식이 와야 해요."],
  // check
  ["a variable without its type at level 1", "val n = 3\n", "2:5 check M-LEVEL-004: 이 레벨에서는 변수에 타입을 적어요. 예: val n: Int = 3"],
  ["an unknown name", "println(score)\n", "2:9 check M-NAME-001: score이라는 이름을 찾을 수 없어요. 먼저 val이나 var로 만들었는지, 철자가 맞는지 확인해 보세요."],
  ["a name used before it is made", "println(n)\nval n: Int = 1\n", "2:9 check M-NAME-001: n이라는 이름을 찾을 수 없어요. 먼저 val이나 var로 만들었는지, 철자가 맞는지 확인해 보세요."],
  ["the same name twice", "val n: Int = 1\nvar n: Int = 2\n", "3:5 check M-NAME-002: n이라는 이름은 이미 있어요. 다른 이름을 쓰거나, 값을 바꾸려면 n = ...처럼 써요."],
  ["changing a val", "val n: Int = 1\nn = 2\n", "3:1 check M-VAL-001: n은(는) val이라 한 번 정하면 바꿀 수 없어요. 바꾸려면 처음 만들 때 var로 만들어요."],
  ["a String into an Int", 'var n: Int = 1\nn = "열"\n', "3:5 check M-TYPE-001: n에는 Int(정수)을(를) 담아야 하는데 String(문자열)이(가) 왔어요."],
  ["an Int into a Double", "val d: Double = 3\n", "2:17 check M-TYPE-001: d에는 Double(소수)을(를) 담아야 하는데 Int(정수)이(가) 왔어요."],
  ["a Double into an Int with +=", "var n: Int = 1\nn += 0.5\n", "3:6 check M-TYPE-001: n에는 Int(정수)을(를) 담아야 하는데 Double(소수)이(가) 왔어요."],
  ["an Int plus a String", 'println(1 + "a")\n', '2:9 check M-TYPE-002: Int(정수) 뒤에 문자열을 바로 더할 수 없어요. 문자열을 앞에 두거나 "${...}"를 써 보세요.'],
  ["a Boolean in arithmetic", "println(true * 2)\n", "2:9 check M-TYPE-002: Boolean(참/거짓)와(과) Int(정수)은(는) *로 계산할 수 없어요."],
  ["minus on a String", 'println(-"a")\n', "2:9 check M-TYPE-002: String(문자열)에는 -를 붙일 수 없어요."],
  ["a comparison before level 2", "println(1 == 1)\n", "2:9 check M-LEVEL-003: ==은(는) 레벨 2에서 배워요. 이 파일은 레벨 1이에요."],
  ["an if before level 2", "if (true) println(1)\n", "2:1 check M-LEVEL-003: if은(는) 레벨 2에서 배워요. 이 파일은 레벨 1이에요."],
  ["a loop before level 2", "while (true) println(1)\n", "2:1 check M-LEVEL-003: while은(는) 레벨 2에서 배워요. 이 파일은 레벨 1이에요."],
  ["an unknown type", "val n: Integer = 1\n", "2:8 check M-TYPE-003: Integer이라는 타입을 찾을 수 없어요. Int, Double, Boolean, Char, String 중에서 골라 보세요."],
  ["a list type before level 4", "val n: List<Int> = 1\n", "2:8 check M-LEVEL-003: < > 안에 타입을 쓰는 것은(는) 레벨 4에서 배워요. 이 파일은 레벨 1이에요."],
  ["a nullable type before level 9", "val n: Int? = 1\n", "2:8 check M-LEVEL-003: null이 될 수 있는 타입(?)은(는) 레벨 9에서 배워요. 이 파일은 레벨 1이에요."],
  ["print without a value", "print()\n", "2:1 check M-CALL-001: print에는 값을 1개 넣어요. 지금은 0개예요."],
  ["println with two values", "println(1, 2)\n", "2:1 check M-CALL-001: println에는 값을 0~1개 넣어요. 지금은 2개예요."],
  ["printing nothing", "println(println())\n", "2:9 check M-TYPE-004: 값이 없는 것(Unit)은 출력하거나 문자열에 넣을 수 없어요."],
  ["calling a variable", "val n: Int = 1\nn(2)\n", "3:1 check M-CALL-003: n은(는) 변수라서 ( )로 부를 수 없어요."],
  ["an unknown function", "printline(1)\n", "2:1 check M-NAME-001: printline이라는 함수를 찾을 수 없어요. 철자가 맞는지 확인해 보세요."],
  ["a value that is not used", "1 + 2\n", "2:1 check M-STMT-001: 계산한 값을 쓰지 않았어요. 변수에 담거나 println으로 출력해 보세요."],
];

for (const [what, body, message] of compileErrors) {
  test(`compile error: ${what}`, () => {
    const source = what === "no level at the top" ? body : LEVEL_1 + body;
    expect(compile(source).error?.message).toBe(message);
  });
}

test("a level that does not exist", () => {
  expect(compile("// 레벨 11\nprintln(1)\n").error?.message).toBe("1:1 level M-LEVEL-001: 레벨은 1부터 10까지예요. 지금은 11이에요.");
});

const LEVEL_2 = "// 레벨 2\n";

const level2Errors: [string, string, string][] = [
  ["an Int as a condition", "if (1) println(1)\n", "2:5 check M-TYPE-005: 조건에는 Boolean(참/거짓)이 와야 하는데 Int(정수)이(가) 왔어요."],
  ["a String as a loop condition", 'while ("yes") println(1)\n', "2:8 check M-TYPE-005: 조건에는 Boolean(참/거짓)이 와야 하는데 String(문자열)이(가) 왔어요."],
  ["a value if without else", "val x: Int = if (true) 1\n", "2:14 check M-TYPE-008: 값으로 쓰는 if에는 else가 꼭 있어야 해요."],
  ["branches of different types", 'val x: Int = if (true) 1 else "a"\n', "2:31 check M-TYPE-009: if의 두 갈래가 내는 값의 타입이 같아야 해요. 지금은 Int(정수)와(과) String(문자열)예요."],
  ["a branch that ends without a value", "val x: Int = if (true) {\n    println(1)\n} else 2\n", "3:5 check M-TYPE-007: 값으로 쓰는 if는 갈래마다 마지막 줄에 값이 있어야 해요."],
  ["break outside a loop", "break\n", "2:1 check M-STMT-003: break는 반복문(while, for) 안에서만 써요."],
  ["continue in an if outside a loop", "if (true) continue\n", "2:11 check M-STMT-003: continue는 반복문(while, for) 안에서만 써요."],
  ["break inside a value if", "while (true) {\n    val x: Int = if (true) {\n        break\n        1\n    } else 2\n}\n", "4:9 check M-STMT-002: 값을 내는 if나 when 안에서는 break를 쓸 수 없어요. 문장으로 바꿔 보세요."],
  ["an Int compared with a Double by ==", "println(1 == 1.0)\n", "2:9 check M-TYPE-002: Int(정수)와(과) Double(소수)은(는) ==로 비교할 수 없어요."],
  ["Booleans compared by <", "println(true < false)\n", "2:9 check M-TYPE-002: Boolean(참/거짓)와(과) Boolean(참/거짓)은(는) <로 비교할 수 없어요."],
  ["&& with an Int", "println(1 && true)\n", "2:9 check M-TYPE-002: &&는 Boolean(참/거짓)끼리만 써요. 지금은 Int(정수)와(과) Boolean(참/거짓)이에요."],
  ["! on an Int", "println(!1)\n", "2:9 check M-TYPE-002: Int(정수)에는 !를 붙일 수 없어요. !는 Boolean(참/거짓)에만 써요."],
  ["a range of Doubles", "for (i in 1..2.5) println(i)\n", "2:14 check M-TYPE-010: 범위에는 Int(정수)만 써요. 지금은 Double(소수)이에요."],
  ["a range outside for", "val r: Int = 1..3\n", "2:14 check M-TYPE-006: 범위는 for (i in 1..10)처럼 for 안에서만 써요."],
  ["changing the loop variable", "for (i in 1..3) i = 2\n", "2:17 check M-VAL-002: i은(는) for의 반복 변수라 바꿀 수 없어요. 다른 변수를 var로 만들어 써 보세요."],
  ["going over a String before level 4", 'for (c in "ab") println(c)\n', "2:11 check M-LEVEL-003: 목록이나 문자열을 for로 도는 것은(는) 레벨 4에서 배워요. 이 파일은 레벨 2이에요."],
  ["a name from inside a block", "if (true) {\n    val inner: Int = 1\n}\nprintln(inner)\n", "5:9 check M-NAME-001: inner이라는 이름을 찾을 수 없어요. 먼저 val이나 var로 만들었는지, 철자가 맞는지 확인해 보세요."],
  ["step without a range", "for (i in 3 step 1) println(i)\n", "2:13 parse M-PARSE-006: step은 1..10 step 2처럼 범위 바로 뒤에 써요."],
  ["a declaration as the only body", "if (true) val x: Int = 1\n", "2:11 parse M-PARSE-005: 여기에서 변수를 만들려면 { }로 감싸 주세요."],
  ["a block that does not close", "while (true) {\n    println(1)\n", "2:14 parse M-PARSE-014: 2번째 줄에서 연 {가 닫히지 않았어요. 짝이 되는 }를 써 주세요."],
];

for (const [what, body, message] of level2Errors) {
  test(`level 2 compile error: ${what}`, () => {
    expect(compile(LEVEL_2 + body).error?.message).toBe(message);
  });
}

test("run error: a step of zero", () => {
  const compiled = compile(LEVEL_2 + "val s: Int = 0\nfor (i in 1..3 step s) println(i)\n");
  expect(compiled.error).toBeNull();
  expect(run(compiled.js!).error).toBe("3:21 run IllegalArgumentException: step은 0보다 커야 해요. 지금은 0이에요.");
});

test("a level that does not exist", () => {
  expect(compile("// 레벨 11\nprintln(1)\n").error?.message).toBe(
    "1:1 level M-LEVEL-001: 레벨은 1부터 10까지예요. 지금은 11이에요.",
  );
});

const runErrors: [string, string, string][] = [
  ["dividing by zero", "val z: Int = 0\nprintln(10 / z)\n", "3:9 run ArithmeticException: 0으로 나눌 수 없어요."],
  ["the remainder of dividing by zero", "val z: Int = 0\nprintln(10 % z)\n", "3:9 run ArithmeticException: 0으로 나눈 나머지는 구할 수 없어요."],
];

for (const [what, body, message] of runErrors) {
  test(`run error: ${what}`, () => {
    const compiled = compile(LEVEL_1 + body);
    expect(compiled.error).toBeNull();
    expect(run(compiled.js!).error).toBe(message);
  });
}

test("a Double divided by zero is not an error, as in Kotlin", () => {
  expect(run(compile(LEVEL_1 + "val z: Int = 0\nprintln(1.0 / z)\nprintln(-1.0 / z)\n").js!)).toMatchObject({
    output: ["Infinity", "-Infinity"],
    error: null,
  });
});

const LEVEL_3 = "// 레벨 3\n";

const level3Errors: [string, string, string][] = [
  ["a function inside a block", "if (true) {\n    fun f() {\n    }\n}\n", "3:9 check M-FUN-002: 함수는 파일 맨 바깥에서만 만들어요."],
  ["the same function twice", "fun f() {\n}\nfun f() {\n}\n", "4:5 check M-NAME-002: f이라는 함수는 이미 있어요. 다른 이름을 써 주세요."],
  ["a function named like the standard library", "fun println() {\n}\n", "2:5 check M-NAME-002: println이라는 함수는 이미 있어요. 다른 이름을 써 주세요."],
  ["the same parameter twice", "fun f(a: Int, a: Int) {\n}\n", "2:15 check M-NAME-002: 매개변수 a이(가) 두 번 있어요. 다른 이름을 써 주세요."],
  ["a way out without return", "fun f(x: Int): Int {\n    if (x > 0) return 1\n}\n", "2:5 check M-FUN-001: f은(는) Int(정수)을(를) 돌려주는 함수라, 끝나기 전에 꼭 return해야 해요."],
  ["return outside a function", "return\n", "2:1 check M-STMT-004: return은 함수 안에서만 써요."],
  ["a value from a function without a return type", "fun f() {\n    return 1\n}\n", "3:12 check M-FUN-003: 값을 돌려주지 않는 함수예요. return 뒤에 값을 쓰지 않아요. 값을 돌려주려면 fun f(): Int처럼 타입을 적어요."],
  ["return without the value", "fun f(): Int {\n    return\n}\n", "3:5 check M-FUN-004: 이 함수는 Int(정수)을(를) 돌려줘야 해요. return 뒤에 값을 써 주세요."],
  ["returning the wrong type", 'fun f(): Int {\n    return "a"\n}\n', "3:12 check M-TYPE-011: 이 함수는 Int(정수)을(를) 돌려줘야 하는데 String(문자열)이(가) 왔어요."],
  ["return inside a value if", "fun f(x: Int): Int {\n    val y: Int = if (x > 0) {\n        return 1\n        2\n    } else 3\n    return y\n}\n", "4:9 check M-STMT-002: 값을 내는 if나 when 안에서는 return을 쓸 수 없어요. 문장으로 바꿔 보세요."],
  ["a variable from outside the function", "val n: Int = 1\nfun f(): Int {\n    return n\n}\n", "4:12 check M-NAME-003: 함수 안에서는 함수 밖의 변수 n을(를) 쓸 수 없어요. 매개변수로 넘겨 주세요."],
  ["a call before the function", "println(f())\nfun f(): Int {\n    return 1\n}\n", "2:9 check M-NAME-004: f 함수는 아래쪽에서 만들어요. 쓰기 전에, 위쪽에서 먼저 만들어 주세요."],
  ["too few values", "fun f(a: Int): Int {\n    return a\n}\nprintln(f())\n", "5:9 check M-CALL-001: f에는 값을 1개 넣어요. 지금은 0개예요."],
  ["a value of the wrong type", 'fun f(a: Int): Int {\n    return a\n}\nprintln(f("a"))\n', "5:11 check M-TYPE-012: f의 a에는 Int(정수)을(를) 넣어야 하는데 String(문자열)이(가) 왔어요."],
  ["changing a parameter", "fun f(a: Int) {\n    a = 2\n}\n", "3:5 check M-VAL-003: a은(는) 매개변수라 바꿀 수 없어요. var로 새 변수를 만들어 써 보세요."],
  ["an expression body", "fun f(): Int = 1\n", "2:14 parse M-PARSE-007: fun f() = ... 모양은 쓰지 않아요. { return ... }처럼 써 주세요."],
  ["printing what a Unit function gives", "fun f() {\n}\nprintln(f())\n", "4:9 check M-TYPE-004: 값이 없는 것(Unit)은 출력하거나 문자열에 넣을 수 없어요."],
  ["a value when without else", "val x: Int = when (1) {\n    1 -> 2\n}\n", "2:14 check M-WHEN-002: 값으로 쓰는 when에는 else가 꼭 있어야 해요."],
  ["else before another entry", "when (1) {\n    else -> println(1)\n    1 -> println(2)\n}\n", "3:5 check M-WHEN-001: else는 when의 맨 마지막에 한 번만 써요."],
  ["a condition of another type than the subject", 'when (1) {\n    "a" -> println(1)\n}\n', "3:5 check M-TYPE-013: when의 대상은 Int(정수)인데 이 조건은 String(문자열)이에요. 같은 타입끼리 비교해요."],
  ["an Int as a condition without a subject", "when {\n    1 -> println(1)\n}\n", "3:5 check M-TYPE-005: 조건에는 Boolean(참/거짓)이 와야 하는데 Int(정수)이(가) 왔어요."],
  ["branches of different types", 'val s: String = when (1) {\n    1 -> "a"\n    else -> 2\n}\n', "4:13 check M-TYPE-009: when의 갈래들이 내는 값의 타입이 같아야 해요. 지금은 String(문자열)와(과) Int(정수)예요."],
  ["in inside when", "when (1) {\n    in 1..3 -> println(1)\n}\n", "3:5 check M-LEVEL-003: in은(는) 레벨 8에서 배워요. 이 파일은 레벨 3이에요."],
];

for (const [what, body, message] of level3Errors) {
  test(`level 3 compile error: ${what}`, () => {
    expect(compile(LEVEL_3 + body).error?.message).toBe(message);
  });
}

test("run error: a recursion that never stops", () => {
  const compiled = compile(LEVEL_3 + "fun f(n: Int): Int {\n    return f(n + 1)\n}\nprintln(f(0))\n");
  expect(compiled.error).toBeNull();
  expect(run(compiled.js!).error).toBe(
    "2:1 run StackOverflowError: f이(가) 자기 자신을 너무 많이 불렀어요. 멈추는 조건이 있는지 확인해 보세요.",
  );
});

test("a deep recursion that stops still works", () => {
  const compiled = compile(LEVEL_3 + "fun sum(n: Int): Int {\n    if (n == 0) return 0\n    return n + sum(n - 1)\n}\nprintln(sum(2000))\n");
  expect(run(compiled.js!)).toMatchObject({ output: ["2001000"], error: null });
});

const LEVEL_4 = "// 레벨 4\n";

const level4Errors: [string, string, string][] = [
  ["a member before level 4", 'val s: String = "a"\nprintln(s.length)\n', "3:11 check M-LEVEL-003: . 뒤에 이름을 쓰는 것은(는) 레벨 4에서 배워요. 이 파일은 레벨 3이에요."],
  ["an index before level 4", 'println("ab"[0])\n', "2:9 check M-LEVEL-003: [ ]은(는) 레벨 4에서 배워요. 이 파일은 레벨 3이에요."],
  ["a member String does not have", 'val s: String = "a"\nprintln(s.size)\n', "3:11 check M-MEMBER-001: String(문자열)에는 size이(가) 없어요."],
  ["a property called like a method", "val xs: List<Int> = listOf(1)\nprintln(xs.size())\n", "3:12 check M-MEMBER-003: size은(는) ( ) 없이 써요. 예: x.size"],
  ["a method read like a property", "val xs: List<Int> = listOf(1)\nprintln(xs.isEmpty)\n", "3:12 check M-MEMBER-004: isEmpty은(는) isEmpty()처럼 ( )를 붙여 불러요."],
  ["adding to a List", "val xs: List<Int> = listOf(1)\nxs.add(2)\n", "3:4 check M-MEMBER-005: List(목록)는 바꿀 수 없어서 add이(가) 없어요. 바꾸려면 mutableListOf로 만들어요."],
  ["changing a List's element", "val xs: List<Int> = listOf(1)\nxs[0] = 2\n", "3:1 check M-MEMBER-005: List(목록)는 바꿀 수 없어요. 바꾸려면 mutableListOf로 만들어요."],
  ["removeLast on a MutableList", "val xs: MutableList<Int> = mutableListOf(1)\nxs.removeLast()\n", "3:4 check M-MEMBER-002: removeLast은(는) 마중 자료구조 Stack(pop)과 Queue(dequeue)에 비슷한 것이 있어요. MutableList에서는 removeAt(list.size - 1)처럼 써요."],
  ["an empty list with no type", "val n: Int = mutableListOf().size\n", "2:14 check M-TYPE-014: 빈 mutableListOf()은 안에 담을 타입을 알려 줘야 해요. 예: mutableListOf<Int>() 또는 val xs: MutableList<Int> = mutableListOf()"],
  ["values of two types in a list", 'val xs: List<Int> = listOf(1, "a")\n', "2:31 check M-TYPE-019: 목록에 넣는 값들은 타입이 같아야 해요. Int(정수) 목록에 String(문자열)이(가) 왔어요."],
  ["a List where a MutableList is wanted", "val xs: MutableList<Int> = listOf(1)\n", "2:28 check M-TYPE-001: xs에는 MutableList<Int>(바꿀 수 있는 목록)을(를) 담아야 하는데 List<Int>(목록)이(가) 왔어요."],
  ["a Double as an index", "val xs: List<Int> = listOf(1)\nprintln(xs[1.0])\n", "3:12 check M-TYPE-017: [ ] 안에는 Int(정수) 칸 번호를 써요. 지금은 Double(소수)이에요."],
  ["an index on an Int", "val n: Int = 1\nprintln(n[0])\n", "3:9 check M-TYPE-016: [ ]는 목록과 문자열에만 써요. 지금은 Int(정수)이에요."],
  ["changing a letter of a String", "val s: String = \"ab\"\ns[0] = 'c'\n", "3:1 check M-TYPE-015: 문자열 안의 글자는 바꿀 수 없어요. 새 문자열을 만들어 주세요."],
  ["adding the wrong type", 'val xs: MutableList<Int> = mutableListOf()\nxs.add("a")\n', "3:8 check M-TYPE-012: add에는 Int(정수)을(를) 넣어야 하는데 String(문자열)이(가) 왔어요."],
  ["sorting Booleans", "val bs: List<Boolean> = listOf(true)\nprintln(bs.sorted())\n", "3:12 check M-TYPE-018: Boolean(참/거짓)은(는) 크기 순서가 없어서 sorted()할 수 없어요."],
  ["indices outside a for", "val xs: List<Int> = listOf(1)\nprintln(xs.indices)\n", "3:9 check M-TYPE-006: indices은(는) for (i in list.indices)처럼 for 안에서만 써요."],
  ["a for over an Int", "for (x in 5) println(x)\n", "2:11 check M-TYPE-020: for로 돌 수 있는 것은 범위, 목록, 문자열이에요. 지금은 Int(정수)이에요."],
  ["<> on the program's own function", "fun f(): Int {\n    return 1\n}\nprintln(f<Int>())\n", "5:9 check M-CALL-004: < >로 타입을 적는 것은 listOf, mutableListOf와 Stack, Queue, Grid 같은 마중 자료구조에만 써요."],
  ["maxOf of an Int and a Double", "println(maxOf(1, 2.0))\n", "2:9 check M-TYPE-002: maxOf에는 같은 타입의 수 2개를 넣어요. 지금은 Int(정수)와(과) Double(소수)이에요."],
  ["a value in ArrayDeque()", "val d: ArrayDeque<Int> = ArrayDeque(1)\n", "2:26 check M-CALL-001: ArrayDeque()에는 값을 넣지 않아요. 만든 다음에 addLast로 넣어요."],
  ["= after something that cannot change", "listOf(1) = 3\n", "2:11 parse M-PARSE-009: = 왼쪽에는 변수 이름, 목록[칸], 객체.프로퍼티가 와야 해요."],
  ["changing the size of a list", "listOf(1).size = 3\n", "2:1 check M-TYPE-023: List<Int>(목록)의 size은(는) 바꿀 수 없어요."],
  ["a List type without what it holds", "val xs: List = listOf(1)\n", "2:9 check M-TYPE-003: List에는 안에 담을 타입을 하나 적어요. 예: List<Int>"],
  ["a List compared with an Int", "println(listOf(1) == 1)\n", "2:9 check M-TYPE-002: List<Int>(목록)와(과) Int(정수)은(는) ==로 비교할 수 없어요."],
];

for (const [what, body, message] of level4Errors) {
  test(`level 4 compile error: ${what}`, () => {
    const source = what.endsWith("before level 4") ? LEVEL_3 + body : LEVEL_4 + body;
    expect(compile(source).error?.message).toBe(message);
  });
}

const level4RunErrors: [string, string, string, string[]][] = [
  ["an index past the end", "val xs: List<Int> = listOf(1, 2)\nprintln(xs[2])\n", "3:9 run IndexOutOfBoundsException: 목록의 칸 번호는 0부터 1까지인데 2번 칸을 찾았어요.", []],
  ["an index into an empty list", "val xs: MutableList<Int> = mutableListOf()\nxs[0] = 1\n", "3:1 run IndexOutOfBoundsException: 목록이 비어 있는데 0번 칸을 찾았어요.", []],
  ["removeAt past the end", "val xs: MutableList<Int> = mutableListOf(1)\nxs.removeAt(-1)\n", "3:1 run IndexOutOfBoundsException: 목록의 칸 번호는 0부터 0까지인데 -1번 칸을 찾았어요.", []],
  ["taking from an empty deque", "val d: ArrayDeque<Int> = ArrayDeque()\nprintln(d.removeFirst())\n", "3:9 run NoSuchElementException: 비어 있어서 꺼낼 것이 없어요.", []],
  ["looking into an empty deque", "val d: ArrayDeque<Int> = ArrayDeque()\nprintln(d.last())\n", "3:9 run NoSuchElementException: 비어 있어서 볼 것이 없어요.", []],
  ["a letter past the end", 'println("ab"[5])\n', "2:9 run StringIndexOutOfBoundsException: 문자열의 칸 번호는 0부터 1까지인데 5번 칸을 찾았어요.", []],
  ["text that is not a number", 'println("12a".toInt())\n', '2:9 run NumberFormatException: "12a"은(는) Int로 바꿀 수 없어요.', []],
  ["a number too big for Int", 'println("2147483648".toInt())\n', '2:9 run NumberFormatException: "2147483648"은(는) Int로 바꿀 수 없어요.', []],
  ["adding while going over a list", "val xs: MutableList<Int> = mutableListOf(1, 2, 3)\nfor (x in xs) {\n    println(x)\n    if (x == 1) xs.add(4)\n}\n", "3:1 run ConcurrentModificationException: for로 도는 동안 목록이 바뀌었어요. 다 돈 다음에 바꾸거나, 칸 번호(indices)로 돌아 보세요.", ["1"]],
];

for (const [what, body, message, printed] of level4RunErrors) {
  test(`level 4 run error: ${what}`, () => {
    const compiled = compile(LEVEL_4 + body);
    expect(compiled.error).toBeNull();
    expect(run(compiled.js!)).toMatchObject({ output: printed, error: message });
  });
}

const LEVEL_5 = "// 레벨 5\n";
const LEVEL_6 = "// 레벨 6\n";

const classErrors: [string, string, string][] = [
  ["a statement outside main", LEVEL_5 + "println(1)\nfun main() {\n}\n", "2:1 check M-STMT-005: 레벨 5부터는 문장을 fun main() { } 안에 써요. 파일 맨 바깥에는 함수와 클래스만 둬요."],
  ["no main", LEVEL_5 + "fun f() {\n}\n", "2:1 check M-FUN-005: 레벨 5부터는 fun main() { ... }에서 프로그램이 시작해요. main 함수를 만들어 주세요."],
  ["main with a parameter", LEVEL_5 + "fun main(x: Int) {\n}\n", "2:5 check M-FUN-006: main은 매개변수와 반환 타입 없이 fun main() { ... }처럼 만들어요."],
  ["a class inside main", LEVEL_5 + "fun main() {\n    class A\n}\n", "3:11 check M-FUN-002: 클래스는 파일 맨 바깥에서만 만들어요."],
  ["private on a top-level function", LEVEL_5 + "private fun f() {\n}\nfun main() {\n}\n", "2:1 check M-MOD-001: private, open 같은 말은 클래스와 클래스 안의 프로퍼티, 메서드에만 붙여요."],
  ["an unknown class", LEVEL_5 + "fun main() {\n    val p = Pointt(1)\n}\n", "3:13 check M-NAME-001: Pointt이라는 함수나 클래스를 찾을 수 없어요. 철자가 맞는지 확인해 보세요."],
  ["too few constructor values", LEVEL_5 + "class P(val x: Int)\nfun main() {\n    val p = P()\n}\n", "4:13 check M-CALL-001: P에는 값을 1개 넣어요. 지금은 0개예요."],
  ["a constructor value of the wrong type", LEVEL_5 + 'class P(val x: Int)\nfun main() {\n    val p = P("a")\n}\n', "4:15 check M-TYPE-012: P의 x에는 Int(정수)을(를) 넣어야 하는데 String(문자열)이(가) 왔어요."],
  ["changing a val property", LEVEL_5 + "class P(val x: Int)\nfun main() {\n    val p = P(1)\n    p.x = 2\n}\n", "5:5 check M-VAL-004: P의 x은(는) val이라 바꿀 수 없어요. 바꾸려면 var로 만들어요."],
  ["a private property from outside", LEVEL_5 + "class P(private val x: Int)\nfun main() {\n    println(P(1).x)\n}\n", "4:18 check M-ACCESS-001: x은(는) private이라 P 밖에서는 쓸 수 없어요."],
  ["a private method from outside", LEVEL_5 + "class P {\n    private fun f(): Int {\n        return 1\n    }\n}\nfun main() {\n    println(P().f())\n}\n", "8:17 check M-ACCESS-001: f은(는) private이라 P 밖에서는 쓸 수 없어요."],
  ["a member the class does not have", LEVEL_5 + "class P\nfun main() {\n    println(P().y)\n}\n", "4:17 check M-MEMBER-001: P(클래스)에는 y이(가) 없어요."],
  ["a method read like a property", LEVEL_5 + "class P {\n    fun f(): Int {\n        return 1\n    }\n}\nfun main() {\n    println(P().f)\n}\n", "8:17 check M-MEMBER-004: f은(는) 메서드라 f()처럼 ( )를 붙여 불러요."],
  ["a property called like a method", LEVEL_5 + "class P(val x: Int)\nfun main() {\n    println(P(1).x())\n}\n", "4:18 check M-MEMBER-003: x은(는) 프로퍼티라 ( ) 없이 써요. 예: 객체.x"],
  ["printing an object without toString", LEVEL_5 + "class P(val x: Int)\nfun main() {\n    println(P(1))\n}\n", "4:13 check M-TYPE-021: P은(는) 출력하는 모양이 정해져 있지 않아요. 클래스 안에 override fun toString(): String { ... }을 만들어 주세요(레벨 6)."],
  ["a property made further down", LEVEL_5 + "class P {\n    val a = b + 1\n    val b = 2\n}\nfun main() {\n}\n", "3:13 check M-NAME-005: b은(는) 아래쪽에서 만들어요. 위쪽에서 먼저 만든 프로퍼티만 쓸 수 있어요."],
  ["this outside a class", LEVEL_5 + "fun main() {\n    println(this)\n}\n", "3:13 check M-THIS-001: this는 클래스 안에서만 써요."],
  ["a plain constructor parameter in a method", LEVEL_5 + "class P(x: Int) {\n    fun f(): Int {\n        return x\n    }\n}\nfun main() {\n}\n", "4:16 check M-NAME-008: x은(는) 생성자 매개변수라 메서드 안에서는 쓸 수 없어요. class P(val x: ...)처럼 val을 붙이면 프로퍼티가 돼요."],
  ["a variable named like a class", LEVEL_5 + "class Point\nfun main() {\n    val Point = 1\n}\n", "4:9 check M-NAME-006: Point은(는) 클래스 이름이에요. 변수에는 다른 이름을 써 주세요."],
  ["two classes of one name", LEVEL_5 + "class A\nclass A\nfun main() {\n}\n", "3:7 check M-NAME-002: A이라는 이름은 이미 있어요. 클래스에 다른 이름을 써 주세요."],
  ["a class named Int", LEVEL_5 + "class Int\nfun main() {\n}\n", "2:7 check M-NAME-002: Int이라는 이름은 이미 있어요. 클래스에 다른 이름을 써 주세요."],
  ["two methods of one name", LEVEL_5 + "class A {\n    fun f() {\n    }\n    fun f() {\n    }\n}\nfun main() {\n}\n", "5:9 check M-NAME-002: A에 f이라는 메서드가 이미 있어요. 같은 이름의 메서드는 하나만 만들어요."],
  ["two properties of one name", LEVEL_5 + "class A(val x: Int) {\n    val x = 2\n}\nfun main() {\n}\n", "3:9 check M-NAME-002: A에 x이라는 프로퍼티가 이미 있어요."],
  ["open before level 6", LEVEL_5 + "open class A\nfun main() {\n}\n", "2:1 check M-LEVEL-003: open은(는) 레벨 6에서 배워요. 이 파일은 레벨 5이에요."],
  ["inheriting before level 6", LEVEL_5 + "class A\nclass B : A()\nfun main() {\n}\n", "3:11 check M-LEVEL-003: 상속은(는) 레벨 6에서 배워요. 이 파일은 레벨 5이에요."],
  ["toString before level 6", LEVEL_5 + 'class A {\n    override fun toString(): String {\n        return "a"\n    }\n}\nfun main() {\n}\n', "3:5 check M-LEVEL-003: override은(는) 레벨 6에서 배워요. 이 파일은 레벨 5이에요."],
  ["inheriting a class that is not open", LEVEL_6 + "class A\nclass B : A()\nfun main() {\n}\n", "3:11 check M-OVERRIDE-006: A은(는) 상속이 막혀 있어요. 부모 클래스에 open을 붙여 open class A처럼 만들어요."],
  ["inheriting Int", LEVEL_6 + "class B : Int()\nfun main() {\n}\n", "2:11 check M-OVERRIDE-009: Int 같은 기본 타입은 상속할 수 없어요. 상속하지 말고 안에 품어(컴포지션) 써 보세요."],
  ["a parent without ()", LEVEL_6 + "open class A\nclass B : A\nfun main() {\n}\n", "3:11 check M-OVERRIDE-011: 부모 클래스 이름 뒤에 ( )를 붙여요. 예: : A()"],
  ["classes that are each other's parent", LEVEL_6 + "open class A : B()\nopen class B : A()\nfun main() {\n}\n", "2:12 check M-OVERRIDE-008: 클래스들이 서로를 부모로 삼을 수 없어요."],
  ["a method of the parent's name without override", LEVEL_6 + "open class A {\n    open fun f() {\n    }\n}\nclass B : A() {\n    fun f() {\n    }\n}\nfun main() {\n}\n", "7:9 check M-OVERRIDE-001: 부모 A에 이미 f이(가) 있어요. 다시 정의하려면 override를 붙여요."],
  ["overriding a method that is not open", LEVEL_6 + "open class A {\n    fun f() {\n    }\n}\nclass B : A() {\n    override fun f() {\n    }\n}\nfun main() {\n}\n", "7:18 check M-OVERRIDE-002: A의 f은(는) 다시 정의할 수 없게 되어 있어요. 부모 메서드에 open을 붙여요."],
  ["overriding what the parent does not have", LEVEL_6 + "open class A\nclass B : A() {\n    override fun g() {\n    }\n}\nfun main() {\n}\n", "4:18 check M-OVERRIDE-004: 부모에게 다시 정의할 g이(가) 없어요. override를 지우거나 이름을 확인해 보세요."],
  ["overriding with other parameter types", LEVEL_6 + "open class A {\n    open fun f(x: Int) {\n    }\n}\nclass B : A() {\n    override fun f(x: String) {\n    }\n}\nfun main() {\n}\n", "7:18 check M-OVERRIDE-003: 다시 정의하는 f은(는) 매개변수 타입과 반환 타입이 부모의 것과 같아야 해요."],
  ["toString without override", LEVEL_6 + 'class A {\n    fun toString(): String {\n        return "a"\n    }\n}\nfun main() {\n}\n', "3:9 check M-OVERRIDE-001: toString은 모든 클래스에 이미 있어요. 다시 정의하려면 override fun toString(): String처럼 override를 붙여요."],
  ["toString that does not give a String", LEVEL_6 + "class A {\n    override fun toString(): Int {\n        return 1\n    }\n}\nfun main() {\n}\n", "3:18 check M-OVERRIDE-003: toString은 String을 돌려줘야 해요. override fun toString(): String"],
  ["a property the parent already has", LEVEL_6 + "open class A {\n    var total = 0\n}\nclass B : A() {\n    var total = 1\n}\nfun main() {\n}\n", "6:9 check M-OVERRIDE-005: 부모 A에 이미 total이(가) 있어요. 다른 이름을 써 주세요."],
  ["the parent's private property", LEVEL_6 + "open class A {\n    private val secret = 1\n}\nclass B : A() {\n    fun f(): Int {\n        return secret\n    }\n}\nfun main() {\n}\n", "7:16 check M-ACCESS-001: secret은(는) private이라 A 밖에서는 쓸 수 없어요."],
  ["a protected property from outside", LEVEL_6 + "open class A {\n    protected val inner = 1\n}\nfun main() {\n    println(A().inner)\n}\n", "6:17 check M-ACCESS-001: inner은(는) protected라 A과(와) 그 자식 클래스 밖에서는 쓸 수 없어요."],
  ["super in a class without a parent", LEVEL_6 + "class A {\n    fun f() {\n        super.f()\n    }\n}\nfun main() {\n}\n", "4:9 check M-SUPER-002: A에는 부모 클래스가 없어요."],
  ["super on its own", LEVEL_6 + "open class A\nclass B : A() {\n    fun f() {\n        println(super)\n    }\n}\nfun main() {\n}\n", "5:17 check M-SUPER-001: super는 super.메서드()처럼 부모의 메서드를 부를 때만 써요."],
  ["a property in the values for the parent", LEVEL_6 + "open class A(val n: Int)\nclass B : A(size) {\n    val size = 3\n}\nfun main() {\n}\n", "3:13 check M-NAME-007: 부모에게 넘기는 값에는 생성자 매개변수만 쓸 수 있어요. 아직 객체가 만들어지기 전이라 프로퍼티와 메서드는 쓸 수 없어요."],
  ["too few values for the parent", LEVEL_6 + "open class A(val n: Int)\nclass B : A()\nfun main() {\n}\n", "3:11 check M-CALL-001: A에는 값을 1개 넣어요. 지금은 0개예요."],
  ["an open property", LEVEL_6 + "open class A {\n    open val x = 1\n}\nfun main() {\n}\n", "3:5 check M-MOD-002: 프로퍼티에는 open, override, abstract를 붙이지 않아요. 메서드에만 붙여요."],
  ["a private override", LEVEL_6 + "open class A {\n    open fun f() {\n    }\n}\nclass B : A() {\n    private override fun f() {\n    }\n}\nfun main() {\n}\n", "7:5 check M-MOD-001: override하는 메서드에는 private을 붙이지 않아요."],
];

for (const [what, source, message] of classErrors) {
  test(`level 5-6 compile error: ${what}`, () => {
    expect(compile(source).error?.message).toBe(message);
  });
}

test("run error: a method that calls itself forever names its class", () => {
  const compiled = compile(LEVEL_5 + "class A {\n    fun f(): Int {\n        return f()\n    }\n}\nfun main() {\n    println(A().f())\n}\n");
  expect(compiled.error).toBeNull();
  expect(run(compiled.js!).error).toBe(
    "3:5 run StackOverflowError: A.f이(가) 자기 자신을 너무 많이 불렀어요. 멈추는 조건이 있는지 확인해 보세요.",
  );
});

test("a run time error inside a method still has its place", () => {
  const compiled = compile(LEVEL_5 + "class Q {\n    private val items = ArrayDeque<Int>()\n    fun take(): Int {\n        return items.removeFirst()\n    }\n}\nfun main() {\n    println(Q().take())\n}\n");
  expect(run(compiled.js!).error).toBe("5:16 run NoSuchElementException: 비어 있어서 꺼낼 것이 없어요.");
});

const LEVEL_7 = "// 레벨 7\n";
const LEVEL_8 = "// 레벨 8\n";

const level78Errors: [string, string, string][] = [
  ["interface before level 7", "// 레벨 6\ninterface A\nfun main() {\n}\n", "2:1 check M-LEVEL-003: interface은(는) 레벨 7에서 배워요. 이 파일은 레벨 6이에요."],
  ["making an interface", LEVEL_7 + "interface A\nfun main() {\n    val a = A()\n}\n", "4:13 check M-ABSTRACT-002: A은(는) 인터페이스라 바로 만들 수 없어요. A을(를) 이어받은 클래스로 만들어요."],
  ["making an abstract class", LEVEL_7 + "abstract class A\nfun main() {\n    val a = A()\n}\n", "4:13 check M-ABSTRACT-002: A은(는) abstract class라 바로 만들 수 없어요. A을(를) 이어받은 클래스로 만들어요."],
  ["a method of the interface not made", LEVEL_7 + "interface Shape {\n    fun area(): Double\n}\nclass Sq : Shape\nfun main() {\n}\n", "5:7 check M-ABSTRACT-001: Sq은(는) Shape의 area을(를) 만들어야 해요. override fun area(...) { ... }을 더해 주세요."],
  ["an interface with ()", LEVEL_7 + "interface A\nclass B : A()\nfun main() {\n}\n", "3:11 check M-OVERRIDE-012: A은(는) 인터페이스라 이름 뒤에 ( )를 붙이지 않아요."],
  ["two parent classes", LEVEL_7 + "open class A\nopen class B\nclass C : A(), B()\nfun main() {\n}\n", "4:16 check M-OVERRIDE-010: 부모 클래스는 하나만 둘 수 있어요. 여러 개를 이어받으려면 인터페이스를 써요."],
  ["a body in an interface", LEVEL_7 + "interface A {\n    fun f() {\n    }\n}\nfun main() {\n}\n", "3:13 check M-INTERFACE-002: 인터페이스의 메서드에는 { } 몸통을 쓰지 않아요. 몸통은 인터페이스를 지키는 클래스가 만들어요."],
  ["abstract fun outside an abstract class", LEVEL_7 + "open class A {\n    abstract fun f()\n}\nfun main() {\n}\n", "3:5 check M-ABSTRACT-003: abstract 메서드는 abstract class 안에만 둬요. abstract class A처럼 만들어요."],
  ["a method without a body", LEVEL_7 + "open class A {\n    fun f()\n}\nfun main() {\n}\n", "3:9 check M-ABSTRACT-004: f에 { } 몸통이 없어요. 몸통 없이 두려면 abstract fun으로 만들어요."],
  ["an abstract method with a body", LEVEL_7 + "abstract class A {\n    abstract fun f() {\n    }\n}\nfun main() {\n}\n", "3:22 check M-ABSTRACT-005: abstract 메서드에는 { } 몸통을 쓰지 않아요."],
  ["super to an abstract method", LEVEL_7 + "abstract class A {\n    abstract fun f()\n}\nclass B : A() {\n    override fun f() {\n        super.f()\n    }\n}\nfun main() {\n}\n", "7:15 check M-SUPER-003: A의 f은(는) 몸통이 없어서 super로 부를 수 없어요."],
  ["an interface that inherits a class", LEVEL_7 + "open class A\ninterface I : A()\nfun main() {\n}\n", "3:15 check M-OVERRIDE-013: 인터페이스는 클래스를 상속할 수 없어요. 다른 인터페이스만 이어받아요."],
  ["printing an interface value", LEVEL_7 + "interface I\nclass A : I {\n    override fun toString(): String {\n        return \"a\"\n    }\n}\nfun main() {\n    val i: I = A()\n    println(i)\n}\n", "10:13 check M-TYPE-021: I은(는) 인터페이스라 출력하는 모양이 정해져 있지 않아요. 이름을 돌려주는 메서드를 만들어 그 값을 출력해 보세요."],
  ["implementing without override", LEVEL_7 + "interface I {\n    fun f()\n}\nclass A : I {\n    fun f() {\n    }\n}\nfun main() {\n}\n", "6:9 check M-OVERRIDE-001: 인터페이스 I에 이미 f이(가) 있어요. 다시 정의하려면 override를 붙여요."],
  ["generics before level 8", LEVEL_7 + "class Box<T>(val x: T)\nfun main() {\n}\n", "2:11 check M-LEVEL-003: <T>은(는) 레벨 8에서 배워요. 이 파일은 레벨 7이에요."],
  ["printing a T", LEVEL_8 + "class Box<T>(val x: T) {\n    fun show() {\n        println(x)\n    }\n}\nfun main() {\n}\n", "4:17 check M-TYPE-024: T은(는) 무엇이든 될 수 있어서 출력하는 모양을 정할 수 없어요. 출력은 T이(가) 정해진 바깥에서 해요."],
  ["a T that cannot be told", LEVEL_8 + "class Box<T>\nfun main() {\n    val b = Box()\n}\n", "4:13 check M-TYPE-026: Box의 T이(가) 어떤 타입인지 알 수 없어요. Box<Int>(...)처럼 < > 안에 적어 주세요."],
  ["a wrong value for T", LEVEL_8 + "class Box<T>(var x: T)\nfun main() {\n    val b = Box(1)\n    b.x = \"a\"\n}\n", "5:11 check M-TYPE-001: x에는 Int(정수)을(를) 담아야 하는데 String(문자열)이(가) 왔어요."],
  ["Box without <>", LEVEL_8 + "class Box<T>(var x: T)\nfun f(b: Box) {\n}\nfun main() {\n}\n", "3:10 check M-TYPE-003: Box에는 < > 안에 타입을 1개 적어요. 예: Box<Int>"],
  ["<> on a method", LEVEL_8 + "class A {\n    fun <T> f(x: T) {\n    }\n}\nfun main() {\n}\n", "3:10 check M-GENERIC-001: 메서드에는 <T>를 붙이지 않아요. 클래스 이름 뒤에 붙이거나, 클래스 밖의 함수로 만들어요."],
  ["reading m[k]", LEVEL_8 + "fun main() {\n    val m = mutableMapOf<String, Int>()\n    println(m[\"a\"])\n}\n", "4:13 check M-LEVEL-005: 맵에서 m[k]로 값을 읽으면 키가 없을 때 null이 나와요. null은 레벨 9에서 배워요. 지금은 m.getOrDefault(k, 기본값)으로 읽어요."],
  ["m[k] += 1", LEVEL_8 + "fun main() {\n    val m = mutableMapOf<String, Int>()\n    m[\"a\"] += 1\n}\n", "4:5 check M-TYPE-029: 맵에는 +=를 쓰지 않아요. m[k] = m.getOrDefault(k, 0) + 1처럼 써요."],
  ["a list as a map key", LEVEL_8 + "fun main() {\n    val m = mutableMapOf<List<Int>, Int>()\n}\n", "3:13 check M-TYPE-025: 집합에 담는 값과 맵의 키에는 Int, Double, Char, String, Boolean과 직접 만든 클래스만 써요. List<Int>(목록)은(는) 쓰지 않아요."],
  ["an empty map without types", LEVEL_8 + "fun main() {\n    val m = mutableMapOf()\n}\n", "3:13 check M-TYPE-014: 빈 mutableMapOf()는 키와 값의 타입을 알려 줘야 해요. 예: mutableMapOf<String, Int>()"],
  ["mutableMapOf with values", LEVEL_8 + "fun main() {\n    val m = mutableMapOf<String, Int>(1)\n}\n", "3:13 check M-CALL-001: mutableMapOf()는 빈 맵으로 만들고, m[키] = 값으로 넣어요."],
  ["in on an Int", LEVEL_8 + "fun main() {\n    println(1 in 5)\n}\n", "3:18 check M-TYPE-028: in 뒤에는 범위, 목록, 집합, 맵을 써요. 지금은 Int(정수)이에요."],
  ["a String in a list of Int", LEVEL_8 + "fun main() {\n    println(\"a\" in listOf(1))\n}\n", "3:13 check M-TYPE-002: List<Int>(목록)에는 Int(정수)만 들어 있어서 String(문자열)이(가) 있는지 물어볼 수 없어요."],
  ["in with step", LEVEL_8 + "fun main() {\n    println(3 in 1..9 step 2)\n}\n", "3:28 check M-TYPE-027: in 뒤의 범위에는 step을 쓰지 않아요. 1..10처럼 써요."],
  ["for over a map", LEVEL_8 + "fun main() {\n    val m = mutableMapOf<String, Int>()\n    for (k in m) {\n    }\n}\n", "4:15 check M-TYPE-020: 맵은 for로 바로 돌지 않아요. for (k in m.keys)처럼 키를 돌아요."],
  ["in condition without subject", LEVEL_8 + "fun main() {\n    when {\n        in 1..2 -> println(1)\n    }\n}\n", "4:9 check M-WHEN-003: in으로 시작하는 조건은 when (값) { in ... -> }처럼 대상이 있는 when에만 써요."],
  ["get on a map", LEVEL_8 + "fun main() {\n    val m = mutableMapOf<String, Int>()\n    m.get(\"a\")\n}\n", "4:7 check M-LEVEL-005: 맵의 get은 키가 없을 때 null을 돌려줘요. null은 레벨 9에서 배워요. 지금은 getOrDefault(k, 기본값)을 써요."],
  ["add to a read-only Set", LEVEL_8 + "fun f(s: Set<Int>) {\n    s.add(1)\n}\nfun main() {\n}\n", "3:7 check M-MEMBER-005: Set(집합)은 바꿀 수 없어서 add이(가) 없어요. 바꾸려면 mutableSetOf로 만들어요."],
  ["mutableSetOf of lists", LEVEL_8 + "fun main() {\n    val s = mutableSetOf(listOf(1))\n}\n", "3:13 check M-TYPE-025: 집합에 담는 값과 맵의 키에는 Int, Double, Char, String, Boolean과 직접 만든 클래스만 써요. List<Int>(목록)은(는) 쓰지 않아요."],
  ["< > on a plain function at level 8", LEVEL_8 + "fun f() {\n}\nfun main() {\n    f<Int>()\n}\n", "5:5 check M-CALL-004: f에는 < >로 타입을 적지 않아요. < >는 타입 매개변수가 있는 함수와 클래스, 목록을 만들 때 써요."],
];

for (const [what, source, message] of level78Errors) {
  test(`level 7-8 compile error: ${what}`, () => {
    expect(compile(source).error?.message).toBe(message);
  });
}

test("run error: removing from a map while going over its keys", () => {
  const compiled = compile(LEVEL_8 + 'fun main() {\n    val m = mutableMapOf<String, Int>()\n    m["a"] = 1\n    m["b"] = 2\n    for (k in m.keys) {\n        m.remove(k)\n    }\n}\n');
  expect(run(compiled.js!).error).toBe("6:5 run ConcurrentModificationException: for로 도는 동안 맵이 바뀌었어요. 다 돈 다음에 바꿔 보세요.");
});

test("run error: adding to a set while going over it", () => {
  const compiled = compile(LEVEL_8 + "fun main() {\n    val s = mutableSetOf(1, 2)\n    for (x in s) {\n        s.add(9)\n    }\n}\n");
  expect(run(compiled.js!).error).toBe("4:5 run ConcurrentModificationException: for로 도는 동안 집합이 바뀌었어요. 다 돈 다음에 바꿔 보세요.");
});

const LEVEL_9 = "// 레벨 9\n";
const LEVEL_10 = "// 레벨 10\n";

const level910Errors: [string, string, string][] = [
  ["using a nullable without a check", LEVEL_9 + "class Node(val value: Int, var next: Node?)\nfun f(n: Node?): Int {\n    return n.value\n}\nfun main() {\n}\n", "4:12 check M-NULL-001: n은(는) null일 수도 있어요. n?.value처럼 ?.를 쓰거나 if (n != null) { ... } 안에서 써요."],
  ["a nullable property without a local", LEVEL_9 + "class Node(val value: Int, var next: Node?)\nfun f(n: Node): Int {\n    if (n.next != null) {\n        return n.next.value\n    }\n    return 0\n}\nfun main() {\n}\n", "5:16 check M-NULL-001: n.next은(는) null일 수도 있어요. n.next?.value처럼 ?.를 쓰거나 val x = n.next처럼 변수에 담아 null인지 검사한 다음 써요. 프로퍼티는 검사한 뒤에도 바뀔 수 있어서 바로 검사할 수 없어요."],
  ["a smart cast lost by assignment", LEVEL_9 + "class Node(val value: Int, var next: Node?)\nfun f(n: Node?): Int {\n    var cur = n\n    if (cur != null) {\n        cur = cur.next\n        return cur.value\n    }\n    return 0\n}\nfun main() {\n}\n", "7:16 check M-NULL-001: cur은(는) null일 수도 있어요. cur?.value처럼 ?.를 쓰거나 if (cur != null) { ... } 안에서 써요."],
  ["null into a non-null type", LEVEL_9 + "fun main() {\n    val x: Int = null\n}\n", "3:18 check M-TYPE-001: x에는 Int(정수)을(를) 담아야 하는데 Nothing?(null)이(가) 왔어요."],
  ["null alone", LEVEL_9 + "fun main() {\n    var x = null\n}\n", "3:13 check M-NULL-002: null만으로는 x의 타입을 알 수 없어요. var x: Node? = null처럼 타입을 적어요."],
  ["Int? in arithmetic", LEVEL_9 + "fun main() {\n    val x: Int? = 3\n    println(x + 1)\n}\n", "4:13 check M-TYPE-002: Int?(null일 수도 있는 정수)와(과) Int(정수)은(는) +로 계산할 수 없어요."],
  ["elvis of different types", LEVEL_9 + "fun main() {\n    val x: Int? = 3\n    println(x ?: \"없음\")\n}\n", "4:13 check M-TYPE-009: ?:의 양쪽은 타입이 같아야 해요. 지금은 Int(정수)와(과) String(문자열)예요."],
  ["setting through ?.", LEVEL_9 + "class Node(val value: Int, var next: Node?)\nfun main() {\n    val n: Node? = null\n    n?.next = null\n}\n", "5:5 check M-NULL-004: ?.로 이어진 프로퍼티에는 값을 넣지 않아요. if (x != null) { x.p = ... }처럼 써요."],
  ["!!", LEVEL_9 + "fun main() {\n    val x: Int? = 3\n    println(x!!)\n}\n", "4:14 parse M-PARSE-004: !!는 마중에서 쓰지 않아요."],
  ["nullable before level 9", "// 레벨 8\nfun main() {\n    val x: Int? = 3\n}\n", "3:12 check M-LEVEL-003: null이 될 수 있는 타입(?)은(는) 레벨 9에서 배워요. 이 파일은 레벨 8이에요."],
  ["safe call before level 9", "// 레벨 8\nfun main() {\n    val s = \"a\"\n    println(s?.length)\n}\n", "4:13 check M-LEVEL-003: ?.은(는) 레벨 9에서 배워요. 이 파일은 레벨 8이에요."],
  ["a lambda before level 10", LEVEL_9 + "fun main() {\n    println(listOf(1).filter { it > 0 })\n}\n", "3:23 check M-LEVEL-003: filter은(는) 레벨 10에서 배워요. 이 파일은 레벨 9이에요."],
  ["a lambda standing alone", LEVEL_10 + "fun main() {\n    val f = { 1 }\n}\n", "3:13 check M-LAMBDA-001: 람다는 list.filter { it > 0 }처럼 람다를 받는 함수에 넘길 때만 써요."],
  ["return in a lambda", LEVEL_10 + "fun f(): Int {\n    listOf(1).forEach {\n        return it\n    }\n    return 0\n}\nfun main() {\n}\n", "4:9 check M-LAMBDA-003: 람다 안에서는 return을 쓰지 않아요. 람다는 마지막 줄의 값을 돌려줘요."],
  ["break in a lambda", LEVEL_10 + "fun main() {\n    for (i in 1..3) {\n        listOf(1).forEach {\n            break\n        }\n    }\n}\n", "5:13 check M-LAMBDA-002: 람다 안에서는 바깥 반복문의 break를 쓰지 않아요."],
  ["filter that does not give a Boolean", LEVEL_10 + "fun main() {\n    println(listOf(1).filter { it + 1 })\n}\n", "3:32 check M-LAMBDA-006: filter의 람다는 Boolean(참/거짓)을(를) 돌려줘야 하는데 Int(정수)이(가) 나와요."],
  ["two parameters for one", LEVEL_10 + "fun main() {\n    println(listOf(1).map { a, b -> a })\n}\n", "3:27 check M-LAMBDA-004: map의 람다는 값을 1개 받아요. 지금은 2개예요."],
  ["sortedBy by objects", LEVEL_10 + "class A\nfun main() {\n    val xs = listOf(A())\n    val ys = xs.sortedBy { it }\n}\n", "5:28 check M-LAMBDA-006: sortedBy의 람다는 크기를 비교할 수 있는 값(수, 문자, 문자열)을(를) 돌려줘야 하는데 A(클래스)이(가) 나와요."],
  ["map that gives nothing", LEVEL_10 + "fun main() {\n    val xs = listOf(1).map { println(it) }\n}\n", "3:30 check M-LAMBDA-006: map의 람다는 값을(를) 돌려줘야 하는데 Unit(값 없음)이(가) 나와요."],
  ["PriorityQueue without import", LEVEL_10 + "fun main() {\n    val q = PriorityQueue<Int>()\n}\n", "3:13 check M-IMPORT-002: PriorityQueue를 쓰려면 파일 맨 위에 import java.util.PriorityQueue를 써요."],
  ["another import", LEVEL_10 + "import java.util.ArrayList\nfun main() {\n}\n", "2:1 check M-IMPORT-001: 마중에서는 import java.util.PriorityQueue 하나만 가져와요."],
  ["PriorityQueue of objects without compareBy", LEVEL_10 + "import java.util.PriorityQueue\nclass A\nfun main() {\n    val q = PriorityQueue<A>()\n}\n", "5:13 check M-TYPE-030: A(클래스)은(는) 크기 순서가 없어서 무엇을 먼저 꺼낼지 몰라요. PriorityQueue<A>(compareBy { ... })처럼 기준을 넣어요."],
  ["printing a PriorityQueue", LEVEL_10 + "import java.util.PriorityQueue\nfun main() {\n    val q = PriorityQueue<Int>()\n    println(q)\n}\n", "5:13 check M-TYPE-021: PriorityQueue는 안에 든 차례가 정렬된 차례와 달라서 출력하지 않아요. poll()로 하나씩 꺼내 출력해요."],
  ["for over a PriorityQueue", LEVEL_10 + "import java.util.PriorityQueue\nfun main() {\n    val q = PriorityQueue<Int>()\n    for (x in q) {\n    }\n}\n", "5:15 check M-TYPE-020: for로 돌 수 있는 것은 범위, 목록, 집합, 문자열이에요. 지금은 PriorityQueue<Int>(우선순위 큐)이에요."],
  ["a polled object into a list", LEVEL_10 + "import java.util.PriorityQueue\nclass A(val n: Int)\nfun main() {\n    val q = PriorityQueue<A>(compareBy<A> { it.n })\n    val xs = mutableListOf<A>()\n    xs.add(q.poll())\n}\n", "7:12 check M-NULL-003: 이 값은 PriorityQueue가 비어 있으면 null이에요. val x: A? = ...처럼 받아 null인지 검사한 다음 넘겨요."],
  ["compareBy without a type", LEVEL_10 + "fun main() {\n    val c = compareBy { 1 }\n}\n", "3:13 check M-TYPE-026: compareBy가 무엇을 비교하는지 알 수 없어요. compareBy<Task> { ... }처럼 < > 안에 적어 주세요."],
  ["import below", LEVEL_10 + "fun main() {\n}\nimport java.util.PriorityQueue\n", "4:1 parse M-PARSE-012: import는 파일 맨 위에 써요."],
];

for (const [what, source, message] of level910Errors) {
  test(`level 9-10 compile error: ${what}`, () => {
    expect(compile(source).error?.message).toBe(message);
  });
}

test("run error: a polled null used as a number", () => {
  const source = LEVEL_10 + "import java.util.PriorityQueue\nfun main() {\n    val q = PriorityQueue<Int>()\n    val x = q.poll()\n    println(x)\n    println(x + 1)\n}\n";
  const result = run(compile(source).js!);
  expect(result.output).toEqual(["null"]);
  expect(result.error).toBe("7:13 run NullPointerException: 값이 null이에요. PriorityQueue가 비어 있지 않은지 먼저 확인해 보세요.");
});

test("run error: take with a negative count", () => {
  const result = run(compile(LEVEL_10 + "fun main() {\n    println(listOf(1).take(-1))\n}\n").js!);
  expect(result.error).toBe("3:13 run IllegalArgumentException: take에는 0 이상의 수를 넣어요. 지금은 -1이에요.");
});

test("run error: changing a list inside forEach", () => {
  const result = run(compile(LEVEL_10 + "fun main() {\n    val xs = mutableListOf(1, 2, 3)\n    xs.forEach { xs.add(it) }\n}\n").js!);
  expect(result.error).toBe(
    "4:5 run ConcurrentModificationException: for로 도는 동안 목록이 바뀌었어요. 다 돈 다음에 바꾸거나, 칸 번호(indices)로 돌아 보세요.",
  );
});

// Codes no other test reached (D-102).
const moreErrors: [string, string, string][] = [
  ["a property in an interface", "// 레벨 7\ninterface A {\n    val x: Int = 1\n}\nfun main() {\n}\n", "3:5 check M-INTERFACE-001: 인터페이스에는 프로퍼티를 두지 않아요. 메서드만 둬요."],
  ["a lambda that gives back nothing", "// 레벨 10\nfun main() {\n    println(listOf(1).filter {\n        val y = it\n    })\n}\n", "4:9 check M-LAMBDA-005: filter의 람다는 마지막 줄에 돌려줄 값을 써요."],
  ["the same modifier twice", "// 레벨 6\nopen open class A\nfun main() {\n}\n", "2:6 parse M-PARSE-011: open을(를) 두 번 썼어요."],
  ["private and protected together", "// 레벨 6\nclass A {\n    private protected val x: Int = 1\n}\nfun main() {\n}\n", "3:13 parse M-PARSE-011: private과 protected는 함께 쓰지 않아요."],
  ["a property of a class checked later", "// 레벨 5\nclass B {\n    val x = A().y\n}\nclass A {\n    val y = 1\n}\nfun main() {\n}\n", "3:17 check M-TYPE-022: A의 y이 어떤 타입인지 아직 몰라요. y을(를) 만들 때 타입을 적어 주세요. 예: val y: Int = ..."],
  ["= in a while condition", "// 레벨 2\nvar x: Int = 1\nwhile (x = 2) {\n}\n", "3:10 parse M-PARSE-013: 조건에서 같은지 물을 때는 ==를 써요. =는 변수에 값을 넣을 때 써요."],
  ["a class body that does not close", "// 레벨 5\nclass A {\n    val x: Int = 1\n", "2:9 parse M-PARSE-014: 2번째 줄에서 연 {가 닫히지 않았어요. 짝이 되는 }를 써 주세요."],
  ["a name one letter off", "// 레벨 5\nfun main() {\n    val count = 1\n    println(cuont)\n}\n", "4:13 check M-NAME-001: cuont이라는 이름을 찾을 수 없어요. 혹시 count인가요?"],
];

for (const [what, source, message] of moreErrors) {
  test(`compile error: ${what}`, () => {
    expect(compile(source).error?.message).toBe(message);
  });
}
