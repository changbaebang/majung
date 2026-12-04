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
    var t = Heap<String>().pop()
    println("after")
    println(t)
    println("end")
}
// 출력:
// ?
