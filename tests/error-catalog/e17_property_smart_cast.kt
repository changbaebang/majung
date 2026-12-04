// 오류: 프로퍼티를 검사하고 바로 사용
// 레벨 9
// 마중: 12:20 check M-NULL-001: head은(는) null일 수도 있어요. head?.value처럼 ?.를 쓰거나 val x = head처럼 변수에 담아 null인지 검사한 다음 써요. 프로퍼티는 검사한 뒤에도 바뀔 수 있어서 바로 검사할 수 없어요.
// Kotlin: smart cast to 'Node' is impossible, because 'head' is a mutable property that could be mutated concurrently.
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
