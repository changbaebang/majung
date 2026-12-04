// 마중 Stack ↔ Kotlin ArrayDeque
// 가장 나중에 넣은 것이 가장 먼저 나와요. 맨 위는 오른쪽 끝이에요.
open class Stack<T> {
    protected val items = ArrayDeque<T>()

    open fun push(x: T) { items.addLast(x) }                  // push = addLast
    open fun pop(): T { return items.removeLast() }           // pop = removeLast
    open fun top(): T { return items.last() }                 // top = last
    open fun size(): Int { return items.size }
    open fun isEmpty(): Boolean { return items.isEmpty() }
    override fun toString(): String { return "$items" }
}
