// 오류: null 가능 값을 바로 사용
// 레벨 9
// Kotlin: Only safe (?.) or non-null asserted (!!.) calls are allowed on a nullable receiver of type 'Node?'.
class Node(val value: Int, var next: Node?)

fun valueOf(node: Node?): Int {
    return node.value
}

fun main() {
}
