// 레벨 5: 큐 — 둥글게 앉아 세 번째마다 빠지기 (요세푸스 문제)
// 1번부터 7번까지 둥글게 앉아 있어요. 세 번째 사람마다 자리에서 일어나요.
// 일어나는 순서는?

fun main() {
    val circle = Queue<Int>()
    for (i in 1..7) {
        circle.enqueue(i)
    }

    val order = mutableListOf<Int>()
    while (!circle.isEmpty()) {
        // 앞의 두 사람은 맨 뒤로 보내고
        for (j in 1..2) {
            circle.enqueue(circle.dequeue())
        }
        // 세 번째 사람이 일어나요
        order.add(circle.dequeue())
    }
    println(order)
}

// 출력:
// [3, 6, 2, 7, 5, 1, 4]
