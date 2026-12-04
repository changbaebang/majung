// 레벨 10: 마중 자료구조 — 힙
// 가장 작은 것이 먼저 나와요. 비교 기준을 주면 그 기준으로 가장 앞인 것이 먼저 나와요.
// Kotlin으로 바꾸면 Java의 PriorityQueue에 연결돼요.

class Task(val name: String, val rank: Int)

fun main() {
    val heap = Heap<Int>()
    for (n in listOf(5, 1, 4, 2, 3)) {
        heap.push(n)
    }
    println(heap.top())
    while (!heap.isEmpty()) {
        print("${heap.pop()} ")
    }
    println()

    val biggest = Heap<Int>(compareBy { -it })
    biggest.push(2)
    biggest.push(9)
    biggest.push(4)
    println(biggest.pop())
    println(biggest.size())

    val tasks = Heap<Task>(compareBy { it.rank })
    tasks.push(Task("숙제", 2))
    tasks.push(Task("밥", 1))
    tasks.push(Task("게임", 3))
    while (!tasks.isEmpty()) {
        println(tasks.pop().name)
    }
}

// 출력:
// 1
// 1 2 3 4 5 
// 9
// 2
// 밥
// 숙제
// 게임
