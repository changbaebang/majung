// 오류: null 가능 값을 바로 사용
// 레벨 9
// 마중: 8:12 check M-NULL-001: node은(는) null일 수도 있어요. node?.value처럼 ?.를 쓰거나 if (node != null) { ... } 안에서 써요.
// Kotlin: only safe (?.) or non-null asserted (!!.) calls are allowed on a nullable receiver of type 'Node?'.
class Node(val value: Int, var next: Node?)

fun valueOf(node: Node?): Int {
    return node.value
}

fun main() {
}
