// 오류: open 없는 클래스 상속
// 레벨 6
// 마중: 11:18 check M-OVERRIDE-006: IntStack은(는) 상속이 막혀 있어요. 부모 클래스에 open을 붙여 open class IntStack처럼 만들어요.
// Kotlin: this type is final, so it cannot be extended.
class IntStack {
    fun size(): Int {
        return 0
    }
}

class SumStack : IntStack()

fun main() {
}
