// 오류: override 빠짐
// 레벨 6
// Kotlin: 'push' hides member of supertype 'IntStack' and needs an 'override' modifier.
open class IntStack {
    open fun push(x: Int) {
    }
}

class SumStack : IntStack() {
    fun push(x: Int) {
    }
}

fun main() {
}
