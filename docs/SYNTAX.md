# 마중 문법

마중은 새 문법을 만들지 않습니다. **Kotlin의 부분집합**이고, 레벨이 올라갈 때마다 쓸 수 있는 문법과 표준 API가 늘어납니다. 이 문서는 레벨마다 무엇을 열고, 무엇을 끝까지 빼는지 정리합니다.

## 기본 규칙

- **어느 레벨이든 마중 코드는 진짜 Kotlin입니다.** 마중이 받아들인 코드는 Kotlin 컴파일러에서도 그대로 컴파일되고 같은 결과를 냅니다.
- **레벨 1–4는 `fun main()`을 생략합니다.** 파일 맨 위에 바로 문장을 씁니다. 이는 Kotlin 스크립트(`.kts`)와 같은 형태이므로 여전히 진짜 Kotlin입니다. 레벨 5부터는 `fun main()`이 있는 `.kt` 파일을 씁니다.
- **레벨 1–4는 변수 선언에 타입을 꼭 적습니다.** `val n: Int = 3`처럼 씁니다. 타입을 먼저 손으로 익히게 하려는 제한입니다. 레벨 5부터는 `val n = 3`처럼 생략할 수 있습니다.
- **열리지 않은 문법을 쓰면** 오류가 아니라 "이건 레벨 N에서 배워요"라는 안내가 나옵니다. ([ERRORS.md](ERRORS.md))
- **출력은 Kotlin과 글자 하나까지 같아야 합니다.** 예: `[1, 2]`, `{사과=3}`, `3.0`, `true`.
- **마중 자료구조(D-109~D-116, 만드는 순서 11–13):** `Stack`, `Queue`, `Grid`, `Table`, `Counter`, `Heap`을 언어로 줍니다. 연산 이름은 교과서(`push`, `pop`, `enqueue`, `dequeue`)를 따르고, 컴파일하면 Kotlin 기본 라이브러리에 연결됩니다([DESIGN.md](DESIGN.md) 13절). 구현되면 아래 레벨 4·8·10 표의 `ArrayDeque`, `mutableMapOf`, `mutableSetOf`, `PriorityQueue`가 학생 코드에서는 마중 자료구조로 바뀝니다. 그때까지 아래 표는 지금 구현을 적습니다.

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

### 레벨 4: 목록과 덱 (`.kts`)

제네릭 타입을 **쓰는 법**(`<Int>`)을 배웁니다. 제네릭을 **만드는 법**은 레벨 8입니다.

| 문법 | 예 |
|---|---|
| 컬렉션 순회 | `for (x in list)`, `for (c in text)`, `for (i in list.indices)` |
| 인덱스 | `list[0]`, `list[0] = 5`, `text[2]` |
| 제네릭 타입 표기 | `MutableList<Int>`, `ArrayDeque<String>` |

| 표준 API | 쓸 수 있는 것 |
|---|---|
| `List`, `MutableList` | `listOf`, `mutableListOf`, `size`, `[i]`, `add`, `removeAt`, `clear`, `indices`, `isEmpty`, `isNotEmpty`, `contains`, `first`, `last`, `sorted`, `sortedDescending` (`x in list`는 레벨 8) |
| `ArrayDeque` | `addLast`, `addFirst`, `removeLast`, `removeFirst`, `last`, `first`, `size`, `isEmpty`, `isNotEmpty`, `clear` |
| `String` | `length`, `[i]`, `split`, `toInt`, `+` |
| 수 | `maxOf`, `minOf` |

스택은 `ArrayDeque`의 `addLast`/`removeLast`/`last`로, 큐는 `addLast`/`removeFirst`/`first`로 씁니다. Kotlin에는 `Stack` 클래스가 따로 없고, 실제 Kotlin 코드에서도 이렇게 씁니다.

`MutableList`의 마지막 원소를 뺄 때는 `removeLast()` 대신 `removeAt(list.size - 1)`을 씁니다. `MutableList.removeLast()`는 Java 21 이상에서 Java 쪽 메서드와 겹쳐 Kotlin 버전에 따라 경고나 오류가 날 수 있습니다. (`ArrayDeque.removeLast()`는 괜찮습니다.)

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
| 컴포지션 | 클래스 안에 `ArrayDeque`를 품고 원하는 메서드만 내놓기 |

### 레벨 6: 상속

| 문법 | 예 |
|---|---|
| 상속을 허락하기 | `open class IntStack`, `open fun push(x: Int)` |
| 상속하기 | `class SumStack : IntStack()` |
| 다시 정의하기 | `override fun push(x: Int)` |
| 부모 부르기 | `super.push(x)` |
| 자식에게만 보이기 | `protected` |

Kotlin 클래스는 기본으로 상속이 막혀 있어서 `open`을 붙여야 합니다. "무엇을 바꿔도 되게 허락할지"를 정하는 것이 이 레벨의 핵심입니다. `ArrayDeque` 같은 표준 컬렉션은 상속하지 않고 컴포지션으로 감쌉니다.

### 레벨 7: 인터페이스와 다형성

| 문법 | 예 |
|---|---|
| 인터페이스 | `interface Container { fun add(x: Int) }` |
| 구현 | `class StackContainer : Container { override fun add(x: Int) { ... } }` |
| 추상 클래스 | `abstract class Shape { abstract fun area(): Double }` |
| 다형성 | `fun search(box: Container)`에 스택이든 큐든 넘기기 |

### 레벨 8: 제네릭, 맵과 집합

| 문법 | 예 |
|---|---|
| 제네릭 클래스 | `open class Stack<T> { ... }` |
| 제네릭 함수 | `fun <T> firstOf(list: List<T>): T` |
| 포함 검사 | `"포도" in set`, `x !in 1..9`, `when (x) { in 90..100 -> ... }` |

| 표준 API | 쓸 수 있는 것 |
|---|---|
| `MutableMap` | `mutableMapOf<K, V>()`, `map[k] = v`, `getOrDefault`, `containsKey`, `remove`, `keys`, `values`, `size`, `isEmpty`, `isNotEmpty`, `clear` |
| `MutableSet` | `mutableSetOf`, `add`, `remove`, `contains`(`in`), `size`, `isEmpty`, `isNotEmpty`, `clear` |

`map[k]`로 읽는 것은 레벨 9에서 배웁니다. 그 전에는 `getOrDefault`로 꺼냅니다. (`map[k]`의 타입은 `Int?`처럼 null이 될 수 있는 타입이기 때문입니다.) 집합의 원소와 맵의 키에는 `Int`, `Double`, `Char`, `String`, `Boolean`과 직접 만든 클래스를 씁니다(D-71). `Table<K, V>`처럼 타입 매개변수를 키로 둘 수 있고, 그 자리에 들어오는 타입이 이 중 하나인지는 쓰는 곳에서 검사합니다(D-103). 맵을 `for`로 돌 때는 `for (k in map.keys)`처럼 키를 돕니다.

제네릭은 클래스와 함수에 `<T>`를 붙이는 데까지입니다. `T` 값은 출력하지 않고, 정해진 바깥에서 출력합니다(D-68).

### 레벨 9: 참조와 null

| 문법 | 예 |
|---|---|
| null이 될 수 있는 타입 | `var next: Node? = null` |
| null 검사와 스마트 캐스트 | `if (node != null) { node.value }` |
| 안전 호출 | `head?.value` |
| 엘비스 연산자 | `head?.value ?: -1` |

| 표준 API | 쓸 수 있는 것 |
|---|---|
| `MutableMap` | `map[k]`, `get`으로 읽기(`V?`), `remove`가 지운 값 돌려주기 |

null 검사는 지역 변수와 매개변수에만 통합니다. 프로퍼티는 `val h = head`처럼 지역 변수에 담아 검사합니다(D-75). `!!`(강제로 null 아님 처리)는 어느 레벨에서도 쓰지 않습니다.

### 레벨 10: 람다와 Kotlin 스타일

| 문법 | 예 |
|---|---|
| 람다 | `{ x -> x * 2 }`, `{ it * 2 }` |
| 고차 함수 | `list.filter { it > 0 }` |
| import | `import java.util.PriorityQueue` (이것 하나만) |

| 표준 API | 쓸 수 있는 것 |
|---|---|
| 컬렉션 함수 | `filter`, `map`, `forEach`, `any`, `all`, `count`, `count()`, `sumOf`, `sortedBy`, `sortedByDescending`, `take`, `repeat` |
| 비교 | `compareBy` |
| `PriorityQueue` | `add`, `poll`, `peek`, `size`, `isEmpty`, `isNotEmpty` |

람다는 이 함수들에 넘길 때만 씁니다. 변수에 담거나 함수 타입(`(Int) -> Int`)을 쓰지 않고, 람다 안에서는 `return`을 쓰지 않습니다(D-78).

`PriorityQueue`는 Kotlin 공통 표준 라이브러리가 아니라 Java(JVM) 클래스입니다. Android와 Spring에서는 늘 쓸 수 있고 알고리즘 문제에 자주 나오므로 예외로 허용합니다. 마중 런타임이 JS로 구현합니다.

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
