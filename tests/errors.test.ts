import { expect, test } from "bun:test";
import { compile, run } from "../src/compile.ts";

// Wrong programs and the error a learner gets: position, stage, code and the Korean message.
// The "// 레벨 1" line is added in front, so line 1 of each source here is line 2 of the file.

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
  ["a keyword of a level that is not built yet", "class A\n", '2:1 parse M-PARSE-002: "class"은(는) 레벨 5에서 배워요. 아직 마중이 지원하지 않아요.'],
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
  ["a nullable type before level 9", "val n: Int? = 1\n", "2:8 check M-LEVEL-003: ?가 붙은 타입은(는) 레벨 9에서 배워요. 이 파일은 레벨 1이에요."],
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

test("a level that is not built yet", () => {
  expect(compile("// 레벨 5\nprintln(1)\n").error?.message).toBe(
    "1:1 level M-LEVEL-002: 레벨 5은 아직 만들고 있어요. 지금 마중은 레벨 4까지 실행할 수 있어요.",
  );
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
  ["a block that does not close", "while (true) {\n    println(1)\n", '4:1 parse M-PARSE-001: }이(가) 와야 하는데 파일 끝이(가) 있어요.'],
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
  expect(run(compile(LEVEL_1 + "val z: Int = 0\nprintln(1.0 / z)\nprintln(-1.0 / z)\n").js!)).toEqual({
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
  ["in inside when", "when (1) {\n    in 1..3 -> println(1)\n}\n", "3:5 parse M-PARSE-008: when 안의 in은 아직 쓰지 않아요. 조건을 x >= 1 && x <= 10처럼 써 보세요."],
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
  expect(run(compiled.js!)).toEqual({ output: ["2001000"], error: null });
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
  ["removeLast on a MutableList", "val xs: MutableList<Int> = mutableListOf(1)\nxs.removeLast()\n", "3:4 check M-MEMBER-002: removeLast은(는) ArrayDeque에 있어요. MutableList에서는 removeAt(list.size - 1)처럼 써요."],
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
  ["<> on the program's own function", "fun f(): Int {\n    return 1\n}\nprintln(f<Int>())\n", "5:9 check M-CALL-004: < >로 타입을 적는 것은 listOf, mutableListOf, ArrayDeque에만 써요."],
  ["maxOf of an Int and a Double", "println(maxOf(1, 2.0))\n", "2:9 check M-TYPE-002: maxOf에는 같은 타입의 수 2개를 넣어요. 지금은 Int(정수)와(과) Double(소수)이에요."],
  ["a value in ArrayDeque()", "val d: ArrayDeque<Int> = ArrayDeque(1)\n", "2:26 check M-CALL-001: ArrayDeque()에는 값을 넣지 않아요. 만든 다음에 addLast로 넣어요."],
  ["= after something that cannot change", "listOf(1).size = 3\n", "2:16 parse M-PARSE-009: = 왼쪽에는 변수 이름이나 목록[칸]이 와야 해요."],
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
    expect(run(compiled.js!)).toEqual({ output: printed, error: message });
  });
}
