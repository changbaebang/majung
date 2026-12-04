// 오류: open 없는 메서드 재정의
// 레벨 6
// 마중: 11:18 check M-OVERRIDE-002: IntStack의 push은(는) 다시 정의할 수 없게 되어 있어요. 부모 메서드에 open을 붙여요.
// Kotlin: 'push' in 'IntStack' is final and cannot be overridden.
open class IntStack {
    fun push(x: Int) {
    }
}

class SumStack : IntStack() {
    override fun push(x: Int) {
    }
}

fun main() {
}
