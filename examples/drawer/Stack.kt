// 레벨 8: 서랍 — 스택
// 가장 나중에 넣은 것이 가장 먼저 나와요.
// 안에는 Kotlin의 ArrayDeque를 품고 있어요(컴포지션).
// open을 붙인 것만 이어받은 클래스에서 다시 정의할 수 있어요.
// 문제를 풀다가 필요한 것이 생기면 서랍으로 와서 더하거나 열어 두세요.

open class Stack<T> {
    private val items = ArrayDeque<T>()

    open fun push(x: T) {
        items.addLast(x)
    }

    open fun pop(): T {
        return items.removeLast()
    }

    fun peek(): T {
        return items.last()
    }

    fun isEmpty(): Boolean {
        return items.isEmpty()
    }

    fun size(): Int {
        return items.size
    }
}
