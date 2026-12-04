// 오류: open 없는 클래스 상속
// 레벨 6
// Kotlin: This type is final, so it cannot be extended.
class IntStack {
    fun size(): Int {
        return 0
    }
}

class SumStack : IntStack()

fun main() {
}
