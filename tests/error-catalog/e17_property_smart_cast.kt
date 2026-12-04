// 오류: 프로퍼티를 검사하고 바로 사용
// 레벨 9
// Kotlin: Smart cast to 'Node' is impossible, because 'head' is a mutable property that could be mutated concurrently.
class Node(val value: Int, var next: Node?)

class LinkedList {
    var head: Node? = null

    fun first(): Int {
        if (head != null) {
            return head.value
        }
        return -1
    }
}

fun main() {
}
