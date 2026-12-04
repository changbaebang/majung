// 레벨 10
import java.util.PriorityQueue

open class Heap<T>(order: Comparator<T>? = null) {
    protected val items = PriorityQueue<T>(order)
    open fun push(x: T) { items.add(x) }
    open fun pop(): T { return items.poll() }
    open fun top(): T { return items.peek() }
}

fun f(s: String) { println("f " + s) }

fun main() {
    println("start")
    val list = mutableListOf<String>()
    list.add(Heap<String>().pop())
    println(list)
    println("end")
}
// 출력:
// ?
