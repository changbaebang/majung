# 마중 설계

만들 언어와 컴파일러를 설명한다. 하나하나를 왜 그렇게 정했는지는 [DECISIONS.md](DECISIONS.md)에 있고, 둘이 다르면 결정 기록이 이긴다. 레벨마다 쓸 수 있는 문법과 API의 목록은 [SYNTAX.md](SYNTAX.md)에 있다.

## 1. 무엇을 만드나

**마중은 중학생이 자료구조와 객체지향을 배워 문제를 풀고, 그대로 Kotlin으로 넘어가게 하는 교육용 언어다.** 마중은 Kotlin의 부분집합이다. 레벨을 올라갈수록 Kotlin 문법이 하나씩 열린다. 마중 코드는 진짜 Kotlin이고, 실행 결과도 Kotlin과 같아야 한다.

[ELOS](https://github.com/changbaebang/elos-rebuild)의 연장선이다. ELOS의 핵심인 "자료구조의 동작을 직접 바꿔 보며, 값이 드나드는 것을 눈으로 본다"를 Kotlin의 상속과 컴포지션으로 잇는다. 컴파일러 구조, 테스트 방식, 플레이그라운드, 작업 방식도 ELOS를 따른다.

```
소스(.kts/.kt) → 토큰 → AST → 레벨 검사 → 타입 검사 → IR → JavaScript
```

브라우저에서 돌아야 하므로 JVM이 아니라 JavaScript로 컴파일한다. Kotlin과 같은 결과를 내기 위해 타입을 검사하고, 그 타입으로 연산과 출력 형식을 정한다.

### 하는 것

- 렉서, 재귀 하강 파서, AST, 레벨 검사, 타입 검사, IR, JavaScript 코드 생성기와 런타임
- [SYNTAX.md](SYNTAX.md)의 레벨 1–10 문법과 표준 API
- 한국어 오류 메시지 ([ERRORS.md](ERRORS.md))
- `examples/`를 기준으로 한 Kotlin 호환 테스트, 단계별 골든 테스트
- 단계별 결과와 실행 과정, 자료구조 그림을 보여 주는 웹 페이지
- 학생이 만든 기본 자료구조를 모아 두고 문제에서 상속해 쓰는 "내 자료구조 서랍" (13절)

### 하지 않는 것

- Kotlin 전체. [SYNTAX.md](SYNTAX.md)의 "끝까지 쓰지 않는 것"은 만들지 않는다.
- JVM 바이트코드, Kotlin/JS 같은 다른 백엔드
- 최적화
- 의존성. Bun과 TypeScript, 브라우저 기본 API만 쓴다.

## 2. ELOS에서 가져오는 것

| ELOS | 마중 | 방식 |
| ---- | ---- | ---- |
| `src/span.ts` | 같음 | 복사 |
| `src/errors.ts` (`ElosError`) | `MajungError`에 오류 코드를 더함 | 복사 후 고침 |
| `src/compile.ts`, `src/cli.ts` | 단계 이름과 옵션(`--level`)만 바꿈 | 복사 후 고침 |
| `tests/golden.test.ts`, `tests/errors.test.ts` | 단계 덤프 비교 구조 | 복사 후 고침 |
| `web/`, `scripts/`, `.github/workflows/pages.yml` | 화면, 빌드, 배포 | 화면 PR에서 복사 후 고침 |
| `src/lexer.ts`, `src/parser.ts`, `src/ast.ts`, `src/lower.ts`, `src/ir.ts`, `src/codegen.ts`, `src/runtime.ts` | Kotlin 문법이라 새로 씀 | 구조와 이름만 참고 |
| (없음) | `src/levels.ts`, `src/check.ts`, `src/types.ts` | 새로 씀 |

## 3. 레벨

레벨마다 열리는 문법과 API는 `src/levels.ts`의 표 한 곳에만 적는다. 다른 파일은 레벨 번호를 직접 쓰지 않고 이 표에 묻는다.

```ts
// 모양 예시
export const LEVELS: LevelDef[] = [
  { level: 1, title: "값과 출력", script: true, requireVarTypes: true,
    syntax: ["val", "var", "templates", "compoundAssign"],
    api: ["println", "print"] },
  { level: 2, title: "조건과 반복", script: true, requireVarTypes: true,
    syntax: ["if", "while", "for", "range", "break", "continue"], api: [] },
  // ...
];
```

- `syntax`: 그 레벨에서 새로 여는 문법 기능의 이름. 파서는 모든 레벨의 문법을 읽고, 레벨 검사 단계가 AST 노드마다 필요한 기능이 열렸는지 본다.
- `api`: 그 레벨에서 새로 여는 표준 API. 타입 검사가 멤버와 함수를 찾을 때 확인한다.
- `script`: `fun main()` 없이 맨 위에 문장을 쓰는 레벨(1–4).
- `requireVarTypes`: 변수 선언에 타입을 꼭 적는 레벨(1–4).
- 앞 레벨에서 연 것은 뒤 레벨에서도 열려 있다.

파일의 레벨은 파일 앞 주석에서 읽고 CLI의 `--level`로 덮어쓴다(D-17).

## 4. 토큰

렉서는 레벨과 상관없이 마중의 모든 토큰을 만든다.

| 토큰 | 글자 |
| ---- | ---- |
| `IDENT` | `[A-Za-z_][A-Za-z0-9_]*`. 한글 이름은 받지 않는다 |
| 예약어 | `val`, `var`, `fun`, `if`, `else`, `when`, `while`, `for`, `in`, `return`, `break`, `continue`, `class`, `interface`, `this`, `super`, `null`, `true`, `false`, `import` |
| 문맥 예약어 | `open`, `override`, `abstract`, `private`, `protected`, `until`, `downTo`, `step`. 렉서는 `IDENT`로 내고 파서가 자리에 따라 읽는다 |
| `INT_LIT` | `12` (D-25) |
| `DOUBLE_LIT` | `1.5` |
| `CHAR_LIT` | `'a'`, 이스케이프 포함 (D-23) |
| `STRING` | `"..."`. 안의 `$이름`, `${식}`은 파서가 템플릿으로 나눈다 |
| 연산자 | `+ - * / %`, `= += -= *= /= %=`, `== != < <= > >=`, `&& \|\| !`, `..`, `?: ?. ?`, `->`, `:` |
| 구분자 | `( ) { } [ ] < > , .` |
| `NEWLINE` | 줄바꿈. 연속 줄바꿈은 하나로 합친다 (D-24) |
| `EOF` | 파일의 끝 |

주석은 `//`와 `/* */`(D-26). 세미콜론은 받지 않는다(D-24).

## 5. 문법

모든 레벨의 문법을 합친 것이다. 괄호 안 숫자는 그 문법이 열리는 레벨이다.

```ebnf
file          = { NL } , { top_item , sep } , EOF ;
top_item      = statement                                         (* 1–4 *)
              | fun_decl                                          (* 3 *)
              | class_decl | interface_decl                       (* 5, 7 *)
              | "import" , "java" , "." , "util" , "." , "PriorityQueue" ;  (* 10 *)
sep           = NL | ( 다음 토큰이 "}" 또는 EOF ) ;             (* ; 는 받지 않음, D-24 *)

statement     = var_decl | assignment | if_expr | when_expr
              | while_stmt | for_stmt | "break" | "continue"
              | "return" , [ expr ] | expr ;
var_decl      = ( "val" | "var" ) , IDENT , [ ":" , type ] , "=" , expr ;
assignment    = target , ( "=" | "+=" | "-=" | "*=" | "/=" | "%=" ) , expr ;
target        = IDENT | postfix , "." , IDENT | postfix , "[" , expr , "]" ;
block         = "{" , { NL } , { statement , sep } , "}" ;
body          = block | statement ;
while_stmt    = "while" , "(" , expr , ")" , body ;                (* 2 *)
for_stmt      = "for" , "(" , IDENT , "in" , expr , ")" , body ;   (* 2 *)

fun_decl      = { modifier } , "fun" , [ type_params ] , IDENT
                , "(" , [ param , { "," , param } ] , ")" , [ ":" , type ] , [ block ] ;
param         = IDENT , ":" , type ;

class_decl    = [ "open" | "abstract" ] , "class" , IDENT , [ type_params ]
                , [ "(" , [ ctor_param , { "," , ctor_param } ] , ")" ]
                , [ ":" , super_type , { "," , super_type } ]
                , [ "{" , { NL } , { member , sep } , "}" ] ;     (* 5 *)
ctor_param    = [ "private" | "protected" ] , [ "val" | "var" ] , IDENT , ":" , type ;
super_type    = type , [ "(" , [ args ] , ")" ] ;                 (* 6, 7 *)
member        = { modifier } , ( var_decl | fun_decl ) ;
modifier      = "private" | "protected" | "open" | "override" | "abstract" ;
interface_decl = "interface" , IDENT , [ type_params ] , "{" , { NL } , { fun_decl , sep } , "}" ;  (* 7 *)

type          = IDENT , [ "<" , type , { "," , type } , ">" ] , [ "?" ] ;   (* <> 4, ? 9 *)
type_params   = "<" , IDENT , { "," , IDENT } , ">" ;            (* 8 *)

expr          = disjunction ;
disjunction   = conjunction , { "||" , conjunction } ;
conjunction   = equality , { "&&" , equality } ;
equality      = comparison , { ( "==" | "!=" ) , comparison } ;
comparison    = in_check , [ ( "<" | ">" | "<=" | ">=" ) , in_check ] ;
in_check      = elvis , [ ( "in" | "!in" ) , elvis ] ;
elvis         = infix_call , { "?:" , infix_call } ;              (* 9 *)
infix_call    = range , { ( "until" | "downTo" | "step" ) , range } ;
range         = additive , [ ".." , additive ] ;
additive      = multiplicative , { ( "+" | "-" ) , multiplicative } ;
multiplicative = prefix , { ( "*" | "/" | "%" ) , prefix } ;
prefix        = { "-" | "!" } , postfix ;
postfix       = primary , { "." , IDENT | "?." , IDENT | call_suffix | "[" , expr , "]" } ;
call_suffix   = [ "<" , type , { "," , type } , ">" ] , "(" , [ args ] , ")" , [ lambda ]
              | lambda ;                                         (* lambda 10 *)
args          = expr , { "," , expr } ;
primary       = INT_LIT | DOUBLE_LIT | CHAR_LIT | string | "true" | "false" | "null"
              | IDENT | "this" | "super" , "." , IDENT
              | "(" , expr , ")" | if_expr | when_expr ;
string        = '"' , { 글자 | "$" , IDENT | "${" , expr , "}" } , '"' ;
if_expr       = "if" , "(" , expr , ")" , body , [ "else" , body ] ;
when_expr     = "when" , [ "(" , expr , ")" ] , "{" , { NL }
                , { when_entry , sep } , "}" ;                    (* 3 *)
when_entry    = ( expr , { "," , expr } | "else" ) , "->" , body ;
lambda        = "{" , [ IDENT , { "," , IDENT } , "->" ] , { NL } , { statement , sep } , "}" ;
```

- 연산자 우선순위는 Kotlin과 같다(위 문법의 순서).
- `if`는 문장으로도 식으로도 쓴다. 식으로 쓰면 `else`가 꼭 있어야 한다.
- 줄바꿈이 문장을 끝낸다. 괄호 `( )`, `[ ]` 안, 줄 끝의 이항 연산자 뒤, 다음 줄 맨 앞의 `.`, `?.`, `?:`, `&&`, `||` 앞에서는 문장이 이어진다(D-24).
- 함수의 식 본문(`fun f() = x`)은 받지 않는다(D-30).

## 6. 타입 검사

마중은 Kotlin과 같은 결과를 내야 하므로 타입을 검사한다. ELOS에는 없던 단계다.

**타입**: `Int`, `Double`, `Boolean`, `Char`, `String`, `Unit`, `List<T>`, `MutableList<T>`, `ArrayDeque<T>`, `Map<K, V>`, `MutableMap<K, V>`, `Set<T>`, `MutableSet<T>`, `IntRange`, `IntProgression`, `PriorityQueue<T>`, `Comparator<T>`, 함수 타입(람다), 사용자 클래스와 인터페이스, 타입 매개변수, 그리고 이들의 `?` 붙은 타입.

**하는 일**

1. **이름 해석**: 블록 스코프(Kotlin과 같음), 클래스 멤버, 매개변수, 지역 변수. 프로퍼티와 메서드는 이름 공간이 다르다(`size`와 `size()`가 함께 있을 수 있다).
2. **타입 추론**: 초기값으로 지역 변수의 타입을 정한다. 기대 타입이 있으면 그것으로 제네릭 인자를 채운다(`val q: ArrayDeque<Int> = ArrayDeque()`). 인자로 채울 수 있으면 인자로 채운다(`mutableListOf(1, 2)`). 람다 매개변수는 표준 API 시그니처에서 정한다.
3. **검사**: 대입과 인자의 타입, `val` 재대입, 반환 타입, `open`/`override`/`abstract` 규칙, 인터페이스 구현, 접근 제한(`private`, `protected`), null 가능 타입을 그냥 쓰는 것.
4. **스마트 캐스트**: 지역 `val`/`var`이 `!= null` 검사 안에 있으면 null이 아닌 타입으로 본다. 그 사이에 다시 대입하면 풀린다.
5. **숫자**: `Int`와 `Double`이 섞인 산술은 `Double`. 대입에서는 자동으로 바꾸지 않는다(`val d: Double = 3`은 오류).

표준 API의 시그니처는 `src/types.ts`의 표에 적고, 레벨 표(`src/levels.ts`)가 그중 어떤 것을 열지 정한다.

확실하지 않은 Kotlin 규칙은 기억으로 정하지 않는다. `examples/`에 예제를 더해 `kotlinc`로 확인한 뒤 구현한다.

## 7. 의미와 JavaScript 대응

| 마중 | JavaScript |
| ---- | ---------- |
| `val x = 1`, `var y = 2` | `const x = 1;`, `let y = 2;` (D-21) |
| `Int`의 `+ - *` | `(a + b) \| 0`, `(a - b) \| 0`, `Math.imul(a, b)` (D-20) |
| `Int`의 `/`, `%` | `__mj.idiv(a, b, 위치)`, `__mj.irem(a, b, 위치)`. 0이면 `ArithmeticException` |
| `Double` 산술 | JS 연산 그대로 |
| `==`, `!=` | 기본 타입이면 `===`, `!==`. 컬렉션이면 `__mj.eq` |
| `"합: ${a}"` | `"합: " + __mj.str(a, 타입)` |
| `println(x)` | `__mj.println(__mj.str(x, 타입))` (D-19) |
| `Char` | 길이 1인 JS 문자열 |
| `s[i]` | `__mj.charAt(s, i, 위치)` |
| `for (i in 1..n)` | 숫자 `for` 반복. 범위 객체를 만들지 않는다 |
| `for (x in list)` | 인덱스 반복. 반복 중 변경은 Kotlin처럼 `ConcurrentModificationException` |
| `when` | `if`/`else if` 사슬 |
| `class A(val n: Int) : B()` | JS `class A extends B`. 프로퍼티는 `$n` 필드 (D-22) |
| `private val items` | `$A$items` 필드. 부모와 자식의 `private` 이름이 겹쳐도 따로 산다 |
| `super.push(x)` | `super.push(x)` |
| `interface` | 생성 코드 없음. 타입 검사에만 쓴다 |
| `null`, `a?.b`, `a ?: b` | `null`, `(a == null ? null : a.$b)`, `__mj.elvis` 또는 임시 변수 |
| `ArrayDeque<T>()`, `mutableListOf()`, `mutableMapOf()`, `mutableSetOf()` | 런타임 클래스 `__mj.ArrayDeque`, `__mj.ArrayList`, `__mj.LinkedHashMap`, `__mj.LinkedHashSet` |
| `PriorityQueue<T>(comparator)` | `__mj.PriorityQueue` (이진 힙) |
| 람다 `{ it * 2 }` | 화살표 함수 `(it) => ...` |

### 런타임 (`src/runtime.ts`)

- 생성한 JavaScript는 `"use strict"`, 런타임 `__mj`, 사용자 코드를 감싼 함수 순서다. 외부 모듈을 불러오지 않는다.
- 표준 컬렉션은 Kotlin과 같은 메서드 이름, 같은 예외, 같은 출력 형식(`[1, 2]`, `{a=1}`)을 가진다.
- 맵과 집합은 넣은 순서를 지킨다. 키는 `Int`, `Char`, `String`, `Boolean`과 사용자 클래스(같은 객체인지로 비교)를 받는다.
- 실행 오류는 Kotlin 예외 이름과 위치를 가진 `MajungError`가 된다. 예: `NoSuchElementException`, `IndexOutOfBoundsException`, `ArithmeticException`, `NumberFormatException`, `StackOverflowError`.
- 걸음 수와 호출 깊이에 상한을 둔다(ELOS D-40을 따름).

## 8. IR

타입 검사가 끝난 AST를 코드 생성에 쓰기 좋게 내린 표현이다. 모든 노드가 `span`과 타입을 가진다.

1. **연산 확정**: `+`를 `IntAdd`, `DoubleAdd`, `StringConcat` 중 하나로 정한다.
2. **호출 정규화**: 표준 API 호출, 사용자 메서드 호출, `super` 호출, 생성자 호출을 대상과 종류가 붙은 `Call` 하나로 만든다.
3. **문법 풀기**: 복합 대입, 문자열 템플릿, `when`, 범위 `for`, `?.`, `?:`를 단순한 노드로 바꾼다.
4. **이름 정리**: 필드 이름(`$n`, `$A$items`), 지역 변수 이름이 JavaScript 예약어와 겹치는 것.

IR은 JSON으로 덤프하고 골든 테스트가 비교한다.

## 9. 폴더

```
src/
  span.ts       Span(줄, 칸, 시작, 끝)
  errors.ts     MajungError(stage, span, code, message)
  levels.ts     레벨 표
  lexer.ts      소스 → Token[]
  parser.ts     Token[] → AST (재귀 하강)
  ast.ts        AST 타입
  check.ts      레벨 검사, 타입 검사
  types.ts      타입 표현과 표준 API 시그니처
  lower.ts      타입이 붙은 AST → IR
  ir.ts         IR 타입
  codegen.ts    IR → JavaScript와 줄 대응표
  runtime.ts    __mj 런타임 소스
  compile.ts    단계를 잇는 진입점, 걸음 실행
  cli.ts        bun run majung run|compile|dump <file> [--level N]
web/            플레이그라운드: index.html, main.ts(화면), worker.ts(실행)
scripts/        check-examples.sh(Kotlin으로 예제 확인), build.ts, dev.ts
examples/       레벨별 예제. // 출력:이 실행 결과의 기준
tests/
  examples.test.ts  구현한 레벨까지의 예제를 마중으로 실행해 // 출력:과 비교
  golden/<이름>/    input.kt(s), tokens.txt, ast.json, ir.json, out.js
  golden.test.ts    단계별 출력 비교
  errors.test.ts    잘못된 입력과 기대 오류
docs/           DESIGN.md, DECISIONS.md, SYNTAX.md, ERRORS.md
```

의존 방향: `lexer → parser → check → lower → codegen`. `levels.ts`, `types.ts`, `span.ts`, `errors.ts`는 어디서나 쓴다. `web/`은 `src/compile.ts`만 import한다.

## 10. 테스트

- **Kotlin 호환**: CI가 `examples/`를 `kotlinc`로 실행해 `// 출력:`과 비교한다(이미 있음).
- **마중 실행**: `bun test`가 `examples/` 가운데 레벨이 `IMPLEMENTED_LEVEL` 이하인 것을 마중으로 실행해 같은 `// 출력:`과 비교한다. 두 테스트가 모두 통과하면 마중 결과가 Kotlin과 같다(D-28).
- **단계 골든**: `tests/golden/`의 작은 입력마다 토큰, AST, IR, JS를 파일로 두고 비교한다.
- **오류**: 잘못된 입력과 기대 오류 코드, 메시지.

## 11. 화면

ELOS 플레이그라운드를 바탕으로 한다. 두 PR로 나눠 만든다(D-84). `web/main.ts`가 화면, `web/worker.ts`가 프로그램 실행을 맡고(D-86), 둘 다 `src/compile.ts`만 import한다.

- 레벨 고르기, 예제 목록(`examples/`), 소스 편집
- 컴파일 과정 탭: 토큰, AST, IR, JavaScript. 양방향 강조
- 한 걸음씩 실행, 되감기, 변수와 호출 스택
- 자료구조 그림: 스택은 세로, 큐와 덱은 가로, 리스트는 칸, 맵은 표, 연결 리스트와 트리는 노드와 화살표
- 실행 오류가 나면 그 순간의 그림을 보여 준다

## 12. 만드는 순서

PR 하나가 한 단계다. 사람이 머지한 뒤 다음 단계를 시작한다.

| 순서 | 작업 | 끝났다는 기준 |
| ---- | ---- | ------------- |
| 1 | 설계 (이 문서) | 레벨 1에 필요한 결정이 모두 `정함` |
| 2 | 뼈대와 레벨 1 | `b01_values.kts`가 마중에서 Kotlin과 같은 출력 |
| 3 | 레벨 2 | `b02_if_loop.kts` |
| 4 | 레벨 3 | `b03_functions.kts` |
| 5 | 레벨 4 | `b04_lists.kts`, `b05_stack_queue.kts` |
| 6 | 레벨 5–6 | `b06_class.kt`, `d01`–`d03`, `p01`–`p03`, `p05`, `p06` |
| 7 | 레벨 7–8 (D-65) | `s06`–`s08`, `d04`–`d06`, `d09`, `p04` |
| 7b | 레벨 9–10 | `s09`, `s10`, `d07`, `d08`, `d10`, `p07` (예제 전부) |
| 8 | 플레이그라운드 (D-84) | 브라우저에서 예제를 고르고 고쳐 실행하고, 토큰·AST·IR·JS를 소스와 맞대어 봄. Pages에 배포됨 |
| 8b | 한 걸음 실행과 시각화 (D-89, D-90) | 브라우저에서 예제가 한 걸음씩 실행되고 자료구조가 그려짐 |
| 9 | 내 자료구조 서랍: 여러 파일 컴파일, 서랍, 문제 다시 쓰기 (13절, D-93) | `p01`–`p07`이 서랍을 상속한 내 자료구조로 풀리고, kotlinc에서도 서랍과 함께 돎 |
| 9b | 플레이그라운드 서랍 탭 (D-97, D-107) | 브라우저에서 서랍을 고치고 문제와 함께 실행함 |
| 10 | 한국어 오류 메시지 (D-100~D-102, D-108) | [ERRORS.md](ERRORS.md) 1차 목록이 테스트로 고정됨 |

## 13. 내 자료구조 서랍

**문제는 표준 컬렉션을 바로 꺼내 풀지 않는다. 학생이 서랍에 만들어 둔 기본 자료구조를 상속해, 그 문제에 맞는 기능을 더한 "내 자료구조"로 푼다(D-91).** 마중이 가르치려는 것은 알고리즘 코드보다 "어떤 자료구조가 필요한지 알아보고, 있는 것을 물려받아 고쳐 쓰는 힘"이다.

### 세 층

| 층 | 누가 만드나 | 예 | 표준 컬렉션 |
| -- | ----------- | -- | ----------- |
| Kotlin 표준 컬렉션 | Kotlin | `ArrayDeque`, `MutableList`, `MutableMap`, `PriorityQueue` | |
| 서랍의 기본 자료구조 | 학생 (처음 것은 마중이 줌) | `open class Stack<T>`, `Queue<T>`, `Grid<T>`, `Table<K, V>`, `Counter<K> : Table<K, Int>` | 안에 품는다(컴포지션, D-6) |
| 문제의 내 자료구조 | 학생, 문제마다 | `class BracketStack : Stack<Char>()`에 `fun closes(c: Char)`를 더함 | 쓰지 않는다 |

서랍의 기본 자료구조에서 무엇을 `open`으로 열어 둘지는 학생이 정한다. 열어 두지 않은 것은 문제에서 바꿀 수 없으므로, 문제를 풀다가 서랍으로 돌아가 고치게 된다. 이것이 D-3에서 말한 "무엇을 바꿔도 되게 허락할지"를 배우는 자리다.

### 어떻게 도는가 (D-94~D-99, D-103~D-105)

- **서랍 파일 (D-94)**: `examples/drawer/`에 기본 자료구조 하나당 파일 하나를 둔다(`Stack.kt`, `Queue.kt`, `Grid.kt`, `Table.kt`, `Counter.kt`). `fun main()` 없이 클래스만 있고, 첫 줄에 레벨을 적는다.
- **합쳐서 컴파일 (D-95)**: 문제를 컴파일할 때 서랍 파일을 함께 읽어 한 프로그램으로 본다. 진짜 Kotlin에서도 `kotlinc examples/drawer/*.kt p01_brackets.kt`로 그대로 돈다(같은 패키지의 여러 파일). 오류와 그림은 어느 파일의 몇째 줄인지 알린다. 이를 위해 `Span`에 파일을 더한다.
- **레벨 (D-96)**: 상속은 레벨 6, 제네릭 만들기는 레벨 8이라 서랍의 기본 자료구조는 레벨 8이다. 문제 풀이는 레벨 8부터 서랍으로 푼다. 레벨 5–7에서는 자료구조 예제(`d01`–`d04`)로 상속과 인터페이스를 연습한다.
- **플레이그라운드 (D-97)**: 소스 옆에 "서랍" 탭을 두고 기본 자료구조 파일을 보여 준다. 학생이 고친 서랍은 브라우저에 남고(`localStorage`), "처음 서랍으로" 버튼으로 되돌린다. 문제를 실행하면 서랍과 함께 컴파일하고, 한 걸음 실행과 그림에도 서랍 클래스가 보인다.
- **예제 규칙 (D-98, D-104 제안)**: `examples/problems/`의 모든 문제는 (1) 서랍의 기본 자료구조를 상속한 클래스를 하나 이상 만들고, (2) 표준 컬렉션(`ArrayDeque`, `mutableMapOf`, `mutableSetOf`, `PriorityQueue`, 목록의 목록)을 직접 만들지 않는다. 입력을 적는 `listOf`와 답을 모으는 `mutableListOf`는 쓴다(D-104). 테스트가 이 규칙을 확인한다. 학생 코드에는 강제하지 않는다.
- **문제 다시 쓰기 (D-99)**:

| 문제 | 서랍에서 물려받을 것 | 내 자료구조 (안) |
| ---- | -------------------- | ---------------- |
| `p01` 괄호 짝 | `Stack<Char>` | `BracketStack`: `closes(c)`로 짝이 맞는지 보고 꺼냄 |
| `p02` 더 따뜻한 날 | `Stack<Int>` | `WaitingDays`: `arrive(today, answer)`로 오늘보다 추운 날을 꺼내며 답을 적음 |
| `p03` 최근 손님 | `Queue<Int>` | `RecentCounter`: `visit(t)`로 손님을 넣고 오래된 손님을 내보냄 |
| `p04` 딱 맞는 두 물건 | `Table<Int, Int>` | `PriceBook`: 가격 → 번호, `partnerOf(price, money)` |
| `p05` 미로 최단 거리 | `Grid<Int>` (+ 서랍의 `Queue<Pos>`를 그대로 씀) | `DistanceGrid`: 칸마다 걸린 횟수, `visited(r, c)` |
| `p06` 섬 개수 | `Grid<Boolean>` | `VisitedGrid`: `paint(map, r, c)`로 붙은 땅을 칠함 |
| `p07` 가장 많이 나온 k개 | `Counter<String>` | `WordCounter`: `top(k)` |
