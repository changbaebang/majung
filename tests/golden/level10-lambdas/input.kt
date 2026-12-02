// 레벨 10
import java.util.PriorityQueue

class Node(val value: Int, var next: Node?)

fun sum(head: Node?): Int {
    var cur = head
    var total = 0
    while (cur != null) {
        total += cur.value
        cur = cur.next
    }
    return total
}

fun main() {
    val list: Node? = Node(1, Node(2, null))
    println(sum(list))
    println(list?.next?.value ?: -1)
    val words = listOf("bb", "a", "ccc")
    println(words.filter { it.length > 1 }.map { w -> w.length })
    println(words.sortedBy { it.length })
    val q = PriorityQueue<String>(compareBy<String> { it.length })
    words.forEach { q.add(it) }
    while (q.isNotEmpty()) {
        println(q.poll().length)
    }
}
