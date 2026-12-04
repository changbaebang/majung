// 오류: override 빠짐
// 레벨 6
// 마중: 11:9 check M-OVERRIDE-001: 부모 IntStack에 이미 push이(가) 있어요. 다시 정의하려면 override를 붙여요.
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
