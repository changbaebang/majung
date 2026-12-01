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
  ["a keyword of a level that is not built yet", "fun f() {}\n", '2:1 parse M-PARSE-002: "fun"은(는) 레벨 3에서 배워요. 아직 마중이 지원하지 않아요.'],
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
  expect(compile("// 레벨 3\nprintln(1)\n").error?.message).toBe(
    "1:1 level M-LEVEL-002: 레벨 3은 아직 만들고 있어요. 지금 마중은 레벨 2까지 실행할 수 있어요.",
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
  ["break inside a value if", "while (true) {\n    val x: Int = if (true) {\n        break\n        1\n    } else 2\n}\n", "4:9 check M-STMT-002: 값을 내는 if 안에서는 break를 쓸 수 없어요. if를 문장으로 바꿔 보세요."],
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
