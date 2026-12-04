# 마중 (Majung)

> 다음 언어를 부르는 첫 언어

**마중**은 중학생이 자료구조와 객체지향을 배우고, 그걸로 문제를 풀고, 그대로 **Kotlin**으로 넘어가도록 돕는 교육용 언어입니다.

이름은 **마중물**에서 왔습니다. 펌프에 물을 한 바가지 부어야 깊은 곳의 물이 올라오듯, 마중을 먼저 배우면 Kotlin이 (그리고 그다음 언어들이) 따라 올라오게 하려는 것이 목표입니다. 예전에 파스칼을 배우고 C로 넘어가던 길처럼, 마중은 그 자체로 끝이 아니라 **길목**입니다.

## ELOS에서 마중으로

마중은 [ELOS](https://github.com/changbaebang/elos-rebuild)를 잇는 프로젝트입니다. ELOS(Easy-Learning OOP with Stack Language)는 2007년 대학 컴파일러 수업의 팀 프로젝트로 만든, 스택으로 객체지향을 배우는 언어입니다. 사용자가 스택의 `PUSH`와 `POP`을 직접 다시 정의하면서 값이 들어가고 나가는 과정을 한 단계씩 볼 수 있었습니다.

| | ELOS | 마중 |
|---|---|---|
| 문법 | 자체 문법 (`:=`, `->`, 대문자 키워드) | **Kotlin의 부분집합** |
| 자료구조 | 스택 하나 | 스택, 큐, 리스트, 맵, 집합, 연결 리스트, 트리, 힙, 그래프 |
| 객체지향 | 스택 템플릿 재정의 (`BASE`, `SELF`) | 클래스, 상속(`open`/`override`/`super`), 인터페이스, 컴포지션 |
| 실행 | 소스 → JavaScript | 소스 → IR → JavaScript (브라우저) |
| 도착점 | 없음 | 진짜 Kotlin (Android, Spring) |

ELOS의 핵심인 "자료구조의 동작을 직접 바꿔 보며 배운다"는 그대로 이어받습니다. ELOS에서 `PUSH`를 다시 정의하던 것은 마중에서 `override fun push`가 됩니다.

## 마중의 약속

1. **마중 코드는 진짜 Kotlin이다.** 마중에서 돌아가는 코드는 고치지 않고 Kotlin 컴파일러에서도 똑같이 돌아갑니다. 마중은 Kotlin의 일부만 쓰게 할 뿐, 새 문법을 만들지 않습니다.
2. **표준 라이브러리를 따로 만들지 않는다.** `ArrayDeque`, `MutableList`, `MutableMap` 같은 Kotlin 표준 API를 그대로 씁니다. 새 자료구조는 학생이 직접 **상속**하거나 **컴포지션**으로 만듭니다.
3. **브라우저에서 돈다.** 설치 없이 웹에서 실행됩니다. 마중 컴파일러가 코드를 IR로 바꾼 뒤 JavaScript로 만들어 실행합니다.
4. **한 단계씩 보인다.** 값이 스택에 들어가고, 큐에서 빠지고, 노드가 연결되는 과정을 줄 단위로 따라가며 볼 수 있습니다.
5. **한국어로 친절하게, 영어 원문도 함께.** 오류는 한국어로 설명하되, 진짜 Kotlin이었다면 어떤 메시지가 나왔을지도 같이 보여 줍니다. 영어 오류 메시지를 읽는 연습도 길목의 일부입니다.

## 맛보기

ELOS의 대표 예제였던 "합계를 아는 스택"을 마중으로 쓰면 이렇습니다.

```kotlin
open class IntStack {
    private val items = ArrayDeque<Int>()

    open fun push(x: Int) {
        items.addLast(x)
    }

    open fun pop(): Int {
        return items.removeLast()
    }
}

class SumStack : IntStack() {
    var total = 0

    override fun push(x: Int) {
        total += x
        super.push(x)   // ELOS의 BASE
    }

    override fun pop(): Int {
        val x = super.pop()
        total -= x
        return x
    }
}

fun main() {
    val s = SumStack()
    s.push(3)
    s.push(5)
    println(s.total)   // 8
}
```

## 레벨

마중은 레벨을 하나씩 올라가며 Kotlin 문법을 조금씩 엽니다. 어느 레벨의 코드든 진짜 Kotlin입니다.

| 레벨 | 주제 | 새로 배우는 것 |
|---|---|---|
| 1 | 값과 출력 | `val`/`var`, 기본 타입, 계산, `println` |
| 2 | 조건과 반복 | `if`, `while`, `for`와 범위, `break`/`continue` |
| 3 | 함수 | `fun`, 매개변수와 반환 타입, 재귀, `when` |
| 4 | 목록과 덱 | `MutableList`, `ArrayDeque`로 스택과 큐 |
| 5 | `main`과 클래스 | `fun main()`, `class`, `private`, 컴포지션 |
| 6 | 상속 | `open`, `override`, `super` |
| 7 | 인터페이스 | `interface`, `abstract`, 다형성 |
| 8 | 제네릭, 맵과 집합 | `class Stack<T>`, `MutableMap`, `MutableSet` |
| 9 | 참조와 null | `Node?`, `?.`, `?:`, 연결 리스트와 트리 |
| 10 | 람다와 Kotlin 스타일 | `{ it }`, `filter`/`map`, `PriorityQueue` |

자세한 문법 범위는 [docs/SYNTAX.md](docs/SYNTAX.md)에 있습니다.

## 구조 (계획)

```
소스(.kt / .kts)
  → 토큰 → AST          한국어 오류
  → 레벨 검사, 타입 검사  레벨에 열린 문법인지, Kotlin 타입 규칙에 맞는지
  → IR                  Kotlin 의미 하나로 고정
  → JavaScript + 런타임  Kotlin 표준 API와 의미(Int 32비트, 정수 나눗셈, 출력 형식)를 JS로 구현
  → 브라우저 실행과 단계별 시각화
```

ELOS의 파이프라인(TypeScript, Bun, 골든 테스트)을 바탕으로 다시 만듭니다. 자세한 설계는 [docs/DESIGN.md](docs/DESIGN.md), 작업 규칙은 [AGENTS.md](AGENTS.md)에 있습니다.

## 폴더

| 경로 | 내용 |
|---|---|
| [docs/DESIGN.md](docs/DESIGN.md) | 컴파일러 설계와 만드는 순서 |
| [docs/SYNTAX.md](docs/SYNTAX.md) | 레벨별로 쓸 수 있는 Kotlin 문법과 표준 API |
| [docs/ERRORS.md](docs/ERRORS.md) | 한국어 오류 메시지 설계 |
| [docs/DECISIONS.md](docs/DECISIONS.md) | 설계 결정 기록 |
| [examples/](examples/README.md) | 기본 문법, 자료구조, 알고리즘 문제 예제 |
| [scripts/check-examples.sh](scripts/check-examples.sh) | 예제를 진짜 Kotlin으로 실행해 기대 출력과 비교 |

## 지금 상태

**레벨 10까지 모두 실행할 수 있습니다.** `val`/`var`, 계산, 문자열 템플릿, `println`/`print`(레벨 1), `if`, `while`, `for`와 범위, `break`/`continue`, 비교·논리 연산(레벨 2), 함수, `return`, 재귀, `when`(레벨 3), `List`/`MutableList`/`ArrayDeque`로 만드는 목록·스택·큐와 문자열 다루기(레벨 4), `fun main()`과 클래스(레벨 5), 상속과 `override`/`super`(레벨 6), 인터페이스와 추상 클래스(레벨 7), 제네릭과 맵·집합, `in`(레벨 8), null과 `?.`/`?:`(레벨 9), 람다와 `PriorityQueue`(레벨 10)를 Kotlin과 같은 결과로 실행합니다. ELOS의 합계 스택도 돌아갑니다. 플레이그라운드(<https://changbaebang.github.io/majung/>)에서 예제를 고르고 고쳐 실행할 수 있습니다. 한 걸음씩 앞뒤로 오가며 변수와 호출 스택, 목록·덱·맵·연결 리스트·트리 그림을 보고, 코드가 토큰, AST, IR, JavaScript로 바뀌는 과정도 볼 수 있습니다. 문제는 표준 컬렉션으로 바로 풀지 않고, "내 자료구조 서랍"(`Stack`, `Queue`, `Grid`, `Table`, `Counter`)을 상속한 내 자료구조로 풉니다. 플레이그라운드에서 서랍을 고치면 이 브라우저에 남습니다([docs/DESIGN.md](docs/DESIGN.md) 13절). 오류는 한국어로, 그 줄과 `^^^` 밑줄, 비슷한 이름 추천(`혹시 score인가요?`), 같은 코드에 kotlinc가 내는 영어 문장("진짜 Kotlin에서는")과 함께 보여 줍니다([docs/ERRORS.md](docs/ERRORS.md)). DESIGN 12절의 만드는 순서를 모두 마쳤습니다.

```sh
bun run majung run examples/basics/b01_values.kts       # 실행
bun run majung compile examples/basics/b01_values.kts   # 만든 JavaScript 보기
bun run majung dump examples/basics/b01_values.kts      # 토큰, AST, IR 보기
bun test                                                # 테스트
bun run dev                                             # 플레이그라운드 (http://localhost:3000)
```

예제는 모두 진짜 Kotlin 코드입니다. CI가 두 가지를 확인합니다.

- `kotlinc`로 모든 예제를 실행해 파일 끝의 `// 출력:`과 같은지 ([scripts/check-examples.sh](scripts/check-examples.sh))
- 마중으로 구현한 레벨까지의 예제를 실행해 같은 `// 출력:`과 같은지 (`bun test`)

둘 다 통과하면 마중의 결과가 Kotlin과 같습니다. 예제를 진짜 Kotlin으로 돌려 보려면:

```sh
kotlinc -script examples/basics/b01_values.kts                  # 레벨 1–4 (main 없음)
kotlinc examples/data-structures/d01_sum_stack.kt -include-runtime -d app.jar && java -jar app.jar
```

## 라이선스

[MIT](LICENSE). [ELOS](https://github.com/changbaebang/elos-rebuild)와 같은 라이선스입니다.
