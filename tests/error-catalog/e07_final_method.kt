// 오류: open 없는 메서드 재정의
// 레벨 6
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
