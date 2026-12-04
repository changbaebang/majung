// 마중 Heap ↔ Java PriorityQueue
// 가장 작은 것(order가 있으면 order로 가장 앞인 것)이 먼저 나와요.
import java.util.PriorityQueue

open class Heap<T>(order: Comparator<T>? = null) {
    protected val items = PriorityQueue<T>(order)

    open fun push(x: T) { items.add(x) }                      // push = add
    open fun pop(): T { return items.poll() }                 // pop = poll
    open fun top(): T { return items.peek() }                 // top = peek
    open fun size(): Int { return items.size }
    open fun isEmpty(): Boolean { return items.isEmpty() }
}
