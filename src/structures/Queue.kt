// 마중 Queue ↔ Kotlin ArrayDeque
// 먼저 넣은 것이 먼저 나와요. 맨 앞은 왼쪽 끝이에요.
open class Queue<T> {
    protected val items = ArrayDeque<T>()

    open fun enqueue(x: T) { items.addLast(x) }               // enqueue = addLast
    open fun dequeue(): T { return items.removeFirst() }      // dequeue = removeFirst
    open fun front(): T { return items.first() }              // front = first
    open fun size(): Int { return items.size }
    open fun isEmpty(): Boolean { return items.isEmpty() }
    override fun toString(): String { return "$items" }
}
