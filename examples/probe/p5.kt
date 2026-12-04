// 레벨 10
import java.util.PriorityQueue

open class Heap<T>(order: Comparator<T>? = null) {
    protected val items = PriorityQueue<T>(order)
    open fun push(x: T) { items.add(x) }
    open fun pop(): T { return items.poll() }
    open fun top(): T { return items.peek() }
}

fun main() {
    println("start")
    val h = Heap<Int>(compareBy { -it })
    h.push(1); h.push(3); h.push(2)
    println(h.pop()); println(h.top())
    println("end")
}
// 출력:
// ?
