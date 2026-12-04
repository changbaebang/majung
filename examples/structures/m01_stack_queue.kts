// 레벨 4: 마중 자료구조 — 스택과 큐
// Stack과 Queue는 마중이 주는 자료구조예요. 연산 이름은 교과서를 따라요.
// Kotlin으로 바꾸면 둘 다 ArrayDeque에 연결돼요. (Kotlin 탭에서 볼 수 있어요.)

// 스택: 가장 나중에 넣은 것이 가장 먼저 나와요.
val plates: Stack<String> = Stack<String>()
plates.push("빨강")
plates.push("파랑")
plates.push("노랑")
println(plates)          // 오른쪽 끝이 맨 위
println(plates.top())
println(plates.pop())
println(plates.pop())
println(plates.size())

// 큐: 먼저 넣은 것이 먼저 나와요.
val line: Queue<Int> = Queue<Int>()
for (n in 1..4) {
    line.enqueue(n * 10)
}
println(line)            // 왼쪽 끝이 맨 앞
println(line.front())
println(line.dequeue())
println(line.dequeue())
println(line)
while (!line.isEmpty()) {
    println("꺼냄: ${line.dequeue()}")
}
println(line.isEmpty())

// 출력:
// [빨강, 파랑, 노랑]
// 노랑
// 노랑
// 파랑
// 1
// [10, 20, 30, 40]
// 10
// 10
// 20
// [30, 40]
// 꺼냄: 30
// 꺼냄: 40
// true
