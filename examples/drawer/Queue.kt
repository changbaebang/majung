// 레벨 8: 서랍 — 큐
// 먼저 줄 선 것이 먼저 나와요.
// 안에는 Kotlin의 ArrayDeque를 품고 있어요(컴포지션).

open class Queue<T> {
    private val items = ArrayDeque<T>()

    open fun enqueue(x: T) {
        items.addLast(x)
    }

    open fun dequeue(): T {
        return items.removeFirst()
    }

    fun peek(): T {
        return items.first()
    }

    fun isEmpty(): Boolean {
        return items.isEmpty()
    }

    fun size(): Int {
        return items.size
    }
}
