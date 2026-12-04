# 마중 예제

모든 예제는 **진짜 Kotlin 코드**입니다. 파일 끝의 `// 출력:` 아래에 실행 결과가 적혀 있고, CI가 실제 `kotlinc`로 실행해서 이 결과와 같은지 확인합니다.

- 레벨 1–4는 `fun main()` 없이 쓰는 `.kts` 파일입니다.
- 레벨 5부터는 `fun main()`이 있는 `.kt` 파일입니다.

## 기본 문법 (`basics/`)

| 파일 | 레벨 | 배우는 것 |
|---|---|---|
| [b01_values.kts](basics/b01_values.kts) | 1 | `val`/`var`, 계산, 문자열 템플릿, 정수 나눗셈 |
| [b02_if_loop.kts](basics/b02_if_loop.kts) | 2 | `if`, `for`와 범위, `while`, `break`/`continue` |
| [b03_functions.kts](basics/b03_functions.kts) | 3 | 함수, `when`, 재귀 |
| [b04_lists.kts](basics/b04_lists.kts) | 4 | `MutableList`, 인덱스, 문자열 순회 |
| [b05_stack_queue.kts](basics/b05_stack_queue.kts) | 4 | `ArrayDeque`로 스택과 큐 |
| [b06_class.kt](basics/b06_class.kt) | 5 | `fun main()`, 클래스, 컴포지션으로 만든 스택 |

## 규칙 확인 (`semantics/`)

수업용이 아니라, 마중이 Kotlin과 같은 결과를 내는지 확인하는 예제입니다.

| 파일 | 레벨 | 확인하는 것 |
|---|---|---|
| [s01_numbers.kts](semantics/s01_numbers.kts) | 1 | Int 넘침, 음수 나눗셈과 나머지, Double 출력 형식(`1.0E7`, `-0.0`), Char, 템플릿, `print` |
| [s02_conditions.kts](semantics/s02_conditions.kts) | 2 | Int와 Double 비교, 문자·문자열 순서, `&&`/`||`의 짧은 계산, 범위와 `step`, 범위는 한 번만 계산, 값을 내는 `if`, 줄 맨 앞 `&&`와 다음 줄 `else` |
| [s03_functions.kts](semantics/s03_functions.kts) | 3 | 반환 타입 없는 함수, 모든 갈래의 `return`, 반복문 안 `return`, 재귀 1000번, 이름이 같은 변수와 함수, `when`의 대상은 한 번만 계산, 문장 `when`은 `else` 없이 |
| [s04_collections.kts](semantics/s04_collections.kts) | 4 | 목록 출력과 `add`/`removeAt`의 반환값, 빈 목록의 타입, 정렬(`-0.0`, 대소문자), 목록끼리 `==`, `ArrayDeque`, `split`, `toInt`, 문자열과 목록 `for`, `indices`, 반복 중 변경의 특이한 끝, `maxOf`/`minOf` |
| [s05_classes.kt](semantics/s05_classes.kt) | 6 | 생성자 매개변수로 처음 값 정하기, 부모 메서드가 자식의 재정의를 부르기, `super`, 부모와 자식의 같은 이름 `private`, `toString`, 객체 `==`, 프로퍼티가 만들어지는 차례, 공통 부모 목록과 `if`, 아래쪽 함수 부르기 |
| [s06_interfaces.kt](semantics/s06_interfaces.kt) | 7 | 인터페이스와 추상 클래스, 부모 하나와 인터페이스 여럿, 인터페이스 타입 목록과 `if` |
| [s07_generics.kt](semantics/s07_generics.kt) | 8 | 제네릭 클래스와 자식, 제네릭 함수, 맵과 집합의 출력과 순서, `remove`, `keys`/`values`, `in`/`!in`, 집합·맵 `==`, `when`의 `in` |
| [s08_map_set_order.kt](semantics/s08_map_set_order.kt) | 8 | `in`의 계산 순서, `keys`는 맵을 들여다보는 창, 도는 중 맵·집합 바꾸기, `values ==`, `0.0`과 `-0.0` 원소 |
| [s09_null.kt](semantics/s09_null.kt) | 9 | null 출력, 상자에 담긴 `Int?`/`Double?`의 `==`, `?.`와 `?:`가 오른쪽을 계산하는 때, null 검사, `[1, null, 3]`, 맵의 `get`/`remove`, `var cur = head`의 타입 |
| [s10_lambdas.kt](semantics/s10_lambdas.kt) | 10 | 컬렉션 함수, `sumOf`의 넘침, `count()`, `take`, `forEach`로 바깥 변수 바꾸기, `repeat`, 안정 정렬, 람다 안의 람다, `PriorityQueue`에서 같은 우선순위의 차례, 빈 큐의 `poll()` |
| [s11_structures.kt](semantics/s11_structures.kt) | 10 | 마중 자료구조의 출력(원소의 `toString`, 겹친 스택), `keys()`는 그때의 목록, `Counter`의 키 차례, `Grid`의 줄, 빈 `Heap`의 `pop`/`top`이 주는 null, 같은 기준의 `Heap` 차례 |

## 마중 자료구조 (`structures/`)

마중이 주는 교과서 자료구조입니다. 연산 이름은 교과서를 따르고, Kotlin 파일로 바꾸면 Kotlin 기본 라이브러리에 연결됩니다([DESIGN.md](../docs/DESIGN.md) 13절). CI는 마중이 만든 Kotlin 파일(연결 클래스가 들어간 것)을 kotlinc로 실행합니다.

| 파일 | 레벨 | 자료구조 | 연결되는 Kotlin |
|---|---|---|---|
| [m01_stack_queue.kts](structures/m01_stack_queue.kts) | 4 | `Stack`, `Queue` | `ArrayDeque` |
| [m02_grid.kts](structures/m02_grid.kts) | 4 | `Grid` | `MutableList<MutableList<T>>` |
| [m03_template.kt](structures/m03_template.kt) | 6 | `Stack`을 틀로 상속하고 재정의, 다형성 | |
| [m04_table_counter.kt](structures/m04_table_counter.kt) | 8 | `Table`, `Counter`, 집합 대신 `Table<K, Boolean>` | `MutableMap` |
| [m05_heap.kt](structures/m05_heap.kt) | 10 | `Heap`, `compareBy`로 기준 주기 | `java.util.PriorityQueue` |

## 자료구조 (`data-structures/`)

| 파일 | 레벨 | 자료구조 | 객체지향 포인트 |
|---|---|---|---|
| [d01_sum_stack.kt](data-structures/d01_sum_stack.kt) | 6 | 스택 | 상속과 재정의 (ELOS 대표 예제) |
| [d02_max_stack.kt](data-structures/d02_max_stack.kt) | 6 | 스택 두 개 | 상속 + 컴포지션 |
| [d03_circle_queue.kt](data-structures/d03_circle_queue.kt) | 5 | 큐 | 요세푸스 문제 |
| [d04_dfs_bfs.kt](data-structures/d04_dfs_bfs.kt) | 7 | 그래프, 스택, 큐 | 인터페이스로 DFS와 BFS를 같은 코드로 |
| [d05_generic_stack.kt](data-structures/d05_generic_stack.kt) | 8 | 스택 | 제네릭 `Stack<T>`, 되돌리기 기록 |
| [d06_map_set.kt](data-structures/d06_map_set.kt) | 8 | 맵, 집합 | 단어 세기, 중복 없애기 |
| [d07_linked_list.kt](data-structures/d07_linked_list.kt) | 9 | 연결 리스트 | null, `?.`, `?:`, 뒤집기 |
| [d08_binary_search_tree.kt](data-structures/d08_binary_search_tree.kt) | 9 | 이진 탐색 트리 | 재귀, 중위 순회 |
| [d09_min_heap.kt](data-structures/d09_min_heap.kt) | 8 | 힙 | 리스트를 품은 컴포지션 |
| [d10_lambda_priority_queue.kt](data-structures/d10_lambda_priority_queue.kt) | 10 | 우선순위 큐 | 람다, `filter`/`map`, `PriorityQueue` |

## 내 자료구조 서랍 (`drawer/`)

문제를 풀 때 바로 꺼내 쓰는 기본 자료구조예요. 처음 것은 마중이 주고, 학생이 고쳐 가며 씁니다. 안에는 Kotlin 표준 컬렉션을 품고 있고, 무엇을 `open`으로 열어 둘지는 학생이 정해요([DESIGN 13절](../docs/DESIGN.md)).

| 파일 | 레벨 | 무엇 | 품고 있는 것 |
|---|---|---|---|
| [Stack.kt](drawer/Stack.kt) | 8 | `open class Stack<T>`: `push`, `pop`, `peek`, `isEmpty`, `size` | `ArrayDeque` |
| [Queue.kt](drawer/Queue.kt) | 8 | `open class Queue<T>`: `enqueue`, `dequeue`, `peek`, `isEmpty`, `size` | `ArrayDeque` |
| [Grid.kt](drawer/Grid.kt) | 8 | `open class Grid<T>(rows, cols, fill)`: `inside`, `get`, `set` | 줄마다 `MutableList` |
| [Table.kt](drawer/Table.kt) | 8 | `open class Table<K, V>`: `put`, `has`, `getOr`, `keys`, `size` | `MutableMap` |
| [Counter.kt](drawer/Counter.kt) | 8 | `open class Counter<K> : Table<K, Int>`: `add`, `countOf` | (`Table`을 이어받음) |

## 알고리즘 문제 (`problems/`)

문제는 모두 새로 쓴 것입니다. 같은 유형을 더 연습하고 싶으면 "비슷한 유형"에 적힌 문제를 찾아보세요. **모든 문제는 서랍의 자료구조를 이어받은 내 자료구조로 풉니다.** 마중과 Kotlin 모두 서랍과 함께 컴파일해요(`kotlinc examples/drawer/*.kt p01_brackets.kt`, `bun run majung run p01_brackets.kt --drawer examples/drawer`).

| 파일 | 레벨 | 핵심 자료구조 | 비슷한 유형 |
|---|---|---|---|
| [p01_brackets.kt](problems/p01_brackets.kt) | 8 | 스택 (`BracketStack : Stack<Char>`) | LeetCode 20. Valid Parentheses |
| [p02_warmer_day.kt](problems/p02_warmer_day.kt) | 8 | 단조 스택 (`WaitingDays : Stack<Int>`) | LeetCode 739. Daily Temperatures |
| [p03_recent_visitors.kt](problems/p03_recent_visitors.kt) | 8 | 큐 (`RecentCounter : Queue<Int>`) | LeetCode 933. Number of Recent Calls |
| [p04_two_items.kt](problems/p04_two_items.kt) | 8 | 표 (`PriceBook : Table<Int, Int>`) | LeetCode 1. Two Sum |
| [p05_maze_bfs.kt](problems/p05_maze_bfs.kt) | 8 | 큐와 격자, BFS (`DistanceGrid : Grid<Int>`) | LeetCode 1926. Nearest Exit from Entrance in Maze |
| [p06_islands.kt](problems/p06_islands.kt) | 8 | 격자와 재귀, DFS (`VisitedGrid : Grid<Boolean>`) | LeetCode 200. Number of Islands |
| [p07_top_k.kt](problems/p07_top_k.kt) | 10 | 세는 표 + 정렬 (`WordCounter : Counter<String>`) | LeetCode 347. Top K Frequent Elements |

## 예제 쓰는 규칙

1. 파일 맨 위 주석에 `레벨 N`을 적습니다(마중이 이것으로 레벨을 정합니다). 문제라면 비슷한 유형과 "생각해 보기"도 적습니다.
2. 그 레벨까지 열린 문법만 씁니다. ([docs/SYNTAX.md](../docs/SYNTAX.md))
3. 파일 끝에 `// 출력:` 줄을 두고, 그 아래에 실행 결과를 한 줄씩 `// `를 붙여 적습니다.
4. `bash scripts/check-examples.sh`로 확인합니다. (`kotlinc`와 `java`가 필요합니다.)
