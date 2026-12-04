# 마중 문법

마중은 새 문법을 만들지 않습니다. **Kotlin의 부분집합**이고, 레벨이 올라갈 때마다 쓸 수 있는 문법과 표준 API가 늘어납니다. 이 문서는 레벨마다 무엇을 열고, 무엇을 끝까지 빼는지 정리합니다.

## 기본 규칙

- **어느 레벨이든 마중 코드는 진짜 Kotlin입니다.** 마중이 받아들인 코드는 Kotlin 컴파일러에서도 그대로 컴파일되고 같은 결과를 냅니다.
- **레벨 1–4는 `fun main()`을 생략합니다.** 파일 맨 위에 바로 문장을 씁니다. 이는 Kotlin 스크립트(`.kts`)와 같은 형태이므로 여전히 진짜 Kotlin입니다. 레벨 5부터는 `fun main()`이 있는 `.kt` 파일을 씁니다.
- **레벨 1–4는 변수 선언에 타입을 꼭 적습니다.** `val n: Int = 3`처럼 씁니다. 타입을 먼저 손으로 익히게 하려는 제한입니다. 레벨 5부터는 `val n = 3`처럼 생략할 수 있습니다.
- **열리지 않은 문법을 쓰면** 오류가 아니라 "이건 레벨 N에서 배워요"라는 안내가 나옵니다. ([ERRORS.md](ERRORS.md))
- **출력은 Kotlin과 글자 하나까지 같아야 합니다.** 예: `[1, 2]`, `{사과=3}`, `3.0`, `true`.
- **마중 자료구조(D-109~D-122):** `Stack`, `Queue`, `Grid`, `Table`, `Counter`, `Heap`을 언어로 줍니다. 연산 이름은 교과서(`push`, `pop`, `enqueue`, `dequeue`)를 따르고, 컴파일하면 Kotlin 기본 라이브러리에 연결됩니다([DESIGN.md](DESIGN.md) 13절). 학생 코드에서는 `ArrayDeque`, `mutableMapOf`, `mutableSetOf`, `PriorityQueue`와 `Map`, `Set` 타입을 쓰지 않고(`M-API-002`가 쓸 자료구조를 알려 줌), 이것들은 마중 자료구조 안에만 있습니다(D-114). `listOf`, `mutableListOf`는 그대로 씁니다.

## 레벨별 문법

### 레벨 1: 값과 출력 (`.kts`)

| 문법 | 예 |
|---|---|
| 읽기 전용 변수, 바꿀 수 있는 변수 | `val name: String = "마중"`, `var n: Int = 0` |
| 기본 타입 | `Int`, `Double`, `Boolean`, `String`, `Char` |
| 산술 | `+ - * / %`, 괄호 |
| 복합 대입 | `+= -= *= /= %=` |
| 문자열 템플릿 | `"안녕, $name"`, `"합: ${a + b}"` |
| 출력 | `println(x)`, `println()`, `print(x)` |
| 주석 | `// 한 줄` |

### 레벨 2: 조건과 반복 (`.kts`)

| 문법 | 예 |
|---|---|
| 비교, 논리 | `== != < <= > >=`, `&& || !` |
| 조건문 | `if (...) { } else if (...) { } else { }` |
| 조건식 | `val big: Int = if (a > b) a else b` |
| 반복 | `while (...) { }` |
| 범위 반복 | `for (i in 1..10)`, `0 until n`, `10 downTo 1`, `step 2` |
| 흐름 제어 | `break`, `continue` |

### 레벨 3: 함수 (`.kts`)

| 문법 | 예 |
|---|---|
| 함수 | `fun square(x: Int): Int { return x * x }` |
| 반환값 없는 함수 | `fun hello(name: String) { ... }` |
| 재귀 | 함수 안에서 자기 자신 부르기 |
| `when` | `when { score >= 90 -> "A" else -> "C" }`, `when (x) { 1 -> ... }` |

### 레벨 4: 목록, 스택과 큐 (`.kts`)

제네릭 타입을 **쓰는 법**(`<Int>`)을 배웁니다. 제네릭을 **만드는 법**은 레벨 8입니다.

| 문법 | 예 |
|---|---|
| 컬렉션 순회 | `for (x in list)`, `for (c in text)`, `for (i in list.indices)` |
| 인덱스 | `list[0]`, `list[0] = 5`, `text[2]` |
| 제네릭 타입 표기 | `MutableList<Int>`, `Stack<String>` |

| 표준 API | 쓸 수 있는 것 |
|---|---|
| `List`, `MutableList` | `listOf`, `mutableListOf`, `size`, `[i]`, `add`, `removeAt`, `clear`, `indices`, `isEmpty`, `isNotEmpty`, `contains`, `first`, `last`, `sorted`, `sortedDescending` (`x in list`는 레벨 8) |
| 마중 `Stack<T>()` | `push`, `pop`, `top`, `size`, `isEmpty` (Kotlin: `ArrayDeque`의 `addLast`, `removeLast`, `last`) |
| 마중 `Queue<T>()` | `enqueue`, `dequeue`, `front`, `size`, `isEmpty` (Kotlin: `ArrayDeque`의 `addLast`, `removeFirst`, `first`) |
| 마중 `Grid<T>(rows, cols, fill)` | `get(r, c)`, `set(r, c, v)`, `inside(r, c)`, `rows`, `cols`, `size`, `isEmpty` (Kotlin: `MutableList<MutableList<T>>`) |
| `String` | `length`, `[i]`, `split`, `toInt`, `+` |
| 수 | `maxOf`, `minOf` |

스택과 큐는 마중 `Stack`과 `Queue`로 씁니다. Kotlin 기본 라이브러리에는 `Stack` 클래스가 따로 없고 `ArrayDeque`로 씁니다. 마중의 Kotlin 탭이 그 연결(`push` = `addLast`)을 보여 줍니다.

`MutableList`의 마지막 원소를 뺄 때는 `removeLast()` 대신 `removeAt(list.size - 1)`을 씁니다. `MutableList.removeLast()`는 Java 21 이상에서 Java 쪽 메서드와 겹쳐 Kotlin 버전에 따라 경고나 오류가 날 수 있습니다.

### 레벨 5: `main`과 클래스 (`.kt`)

파일 맨 바깥에는 클래스와 함수만 두고, 프로그램은 `fun main()`에서 시작해요. 클래스와 함수는 순서와 상관없이 서로 부를 수 있어요.

| 문법 | 예 |
|---|---|
| 프로그램 시작점 | `fun main() { ... }` |
| 클래스 | `class Student(val name: String, var score: Int) { ... }` |
| 프로퍼티, 메서드 | `var total = 0`, `fun describe(): String { ... }` |
| `this` | `this.score` |
| 감추기 | `private` |
| 타입 생략 | `val s = Student("민지", 80)` |
| 컴포지션 | 클래스 안에 목록이나 마중 자료구조를 품고 원하는 메서드만 내놓기 |

### 레벨 6: 상속

| 문법 | 예 |
|---|---|
| 상속을 허락하기 | `open class IntStack`, `open fun push(x: Int)` |
| 상속하기 | `class SumStack : IntStack()` |
| 다시 정의하기 | `override fun push(x: Int)` |
| 부모 부르기 | `super.push(x)` |
| 자식에게만 보이기 | `protected` |

Kotlin 클래스는 기본으로 상속이 막혀 있어서 `open`을 붙여야 합니다. "무엇을 바꿔도 되게 허락할지"를 정하는 것이 이 레벨의 핵심입니다. 마중 자료구조는 연산이 모두 `open`이라 틀로 이어받아 재정의합니다: `class SumStack : Stack<Int>()`. 이것은 레벨 6에서 `< >`만으로 쓰고 제네릭(레벨 8)을 기다리지 않습니다(D-115).

### 레벨 7: 인터페이스와 다형성

| 문법 | 예 |
|---|---|
| 인터페이스 | `interface Container { fun add(x: Int) }` |
| 구현 | `class StackContainer : Container { override fun add(x: Int) { ... } }` |
| 추상 클래스 | `abstract class Shape { abstract fun area(): Double }` |
| 다형성 | `fun search(box: Container)`에 스택이든 큐든 넘기기 |

### 레벨 8: 제네릭, 표와 세기

| 문법 | 예 |
|---|---|
| 제네릭 클래스 | `open class Stack<T> { ... }` |
| 제네릭 함수 | `fun <T> firstOf(list: List<T>): T` |
| 포함 검사 | `3 in list`, `x !in 1..9`, `when (x) { in 90..100 -> ... }` |

| 표준 API | 쓸 수 있는 것 |
|---|---|
| 마중 `Table<K, V>()` | `put`, `getOr`, `has`, `remove`, `keys`, `size`, `isEmpty` (Kotlin: `MutableMap`) |
| 마중 `Counter<K>()` | `add`, `count`, `keys`, `size`, `isEmpty` (Kotlin: `MutableMap<K, Int>`) |

집합은 `Table<K, Boolean>`(본 적 있으면 `true`)이나 `Counter`로 대신합니다. 표의 키에는 `Int`, `Double`, `Char`, `String`, `Boolean`과 직접 만든 클래스를 씁니다(D-71). `Table<K, V>`처럼 타입 매개변수를 키로 둘 수 있고, 그 자리에 들어오는 타입이 이 중 하나인지는 쓰는 곳에서 검사합니다(D-103). 표를 `for`로 돌 때는 `for (k in table.keys())`처럼 키 목록을 돕니다.

제네릭은 클래스와 함수에 `<T>`를 붙이는 데까지입니다. `T` 값은 출력하지 않고, 정해진 바깥에서 출력합니다(D-68).

### 레벨 9: 참조와 null

| 문법 | 예 |
|---|---|
| null이 될 수 있는 타입 | `var next: Node? = null` |
| null 검사와 스마트 캐스트 | `if (node != null) { node.value }` |
| 안전 호출 | `head?.value` |
| 엘비스 연산자 | `head?.value ?: -1` |

null 검사는 지역 변수와 매개변수에만 통합니다. 프로퍼티는 `val h = head`처럼 지역 변수에 담아 검사합니다(D-75). `!!`(강제로 null 아님 처리)는 어느 레벨에서도 쓰지 않습니다.

### 레벨 10: 람다와 Kotlin 스타일

| 문법 | 예 |
|---|---|
| 람다 | `{ x -> x * 2 }`, `{ it * 2 }` |
| 고차 함수 | `list.filter { it > 0 }` |
| import | `import java.util.PriorityQueue` (이것 하나만. 마중 `Heap`이 연결해 주므로 쓸 일은 없습니다) |

| 표준 API | 쓸 수 있는 것 |
|---|---|
| 컬렉션 함수 | `filter`, `map`, `forEach`, `any`, `all`, `count`, `count()`, `sumOf`, `sortedBy`, `sortedByDescending`, `take`, `repeat` |
| 비교 | `compareBy` |
| 마중 `Heap<T>()`, `Heap<T>(compareBy { ... })` | `push`, `pop`, `top`, `size`, `isEmpty` (Kotlin: `java.util.PriorityQueue`의 `add`, `poll`, `peek`) |

람다는 이 함수들에 넘길 때만 씁니다. 변수에 담거나 함수 타입(`(Int) -> Int`)을 쓰지 않고, 람다 안에서는 `return`을 쓰지 않습니다(D-78).

`Heap`이 연결되는 `PriorityQueue`는 Kotlin 공통 표준 라이브러리가 아니라 Java(JVM) 클래스입니다. Android와 Spring에서는 늘 쓸 수 있고 알고리즘 문제에 자주 나옵니다. 마중 런타임이 JS로 구현합니다. 빈 `Heap`의 `pop`, `top`은 null을 주고, 그 null이 어디서 오류가 되는지는 Kotlin을 따릅니다(D-120).

## 끝까지 쓰지 않는 것

교육 범위 밖이거나, 중학생에게 부담이 크거나, 브라우저 런타임에서 Kotlin과 똑같이 맞추기 어려운 것들입니다.

| 빠지는 것 | 이유 |
|---|---|
| `!!` | null 안전성을 피해 가는 습관이 생김 |
| 코루틴, 스레드 | 교육 범위 밖 |
| `object`, `companion object` | 레벨 구성에 필요 없음 |
| `sealed`, `enum` | 나중에 검토 |
| 확장 함수, 연산자 오버로딩, `by` 위임 | 문법이 같은데 의미가 달라 보여 헷갈림 |
| `lateinit`, `inline`, `reified`, `typealias` | 고급 기능 |
| 패키지, `import` (PriorityQueue 제외) | 파일 하나로 충분 |
| 어노테이션, `internal` | 교육 범위 밖 |
| 레이블(`break@outer`), `do-while` | 거의 안 씀 |

## 나중에 검토할 것

| 후보 | 생각 |
|---|---|
| `data class` | `toString`과 `==`를 공짜로 줘서 편하지만, 그 전에 직접 만들어 보는 게 먼저 |
| `try`/`catch`/`throw` | 지금은 실행 오류가 나면 멈추고 한국어로 설명 |
| `IntArray`, `Array` | 지금은 `List`로 충분. C++로 넘어갈 때를 생각하면 필요할 수 있음 |
| 기본값·이름 붙인 인자 | 편리하지만 필수는 아님 |
| `Long` | 큰 수 문제가 필요해지면 |

## ELOS와 대응표

| ELOS | 마중 (Kotlin) |
|---|---|
| `X := 1` | `var x: Int = 1`, `x = 1` |
| `PRINT X` | `println(x)` |
| `=`, `<>` (비교) | `==`, `!=` |
| `AND`, `OR` | `&&`, `||` |
| `IF` / `ELSEIF` / `ELSE` | `if` / `else if` / `else` |
| `WHILE`, `BREAK`, `CONTINUE` | `while`, `break`, `continue` |
| `STACK()` | `Stack<Int>()` (Kotlin 출력에서는 `ArrayDeque<Int>`에 연결) |
| `A -> PUSH(1)` | `a.push(1)` (= `addLast(1)`) |
| `A -> POP()` | `a.pop()` (= `removeLast()`) |
| `A -> TOP()` | `a.top()` (= `last()`) |
| `S : TEMPLATE : STACK` | `class S : Stack<Int>()` |
| `S()` | `S()` |
| `FUNC_DEF` | `fun`, `override fun` |
| `BASE` | `super` |
| `SELF` | `this` |
| `RETURN` | `return` |
