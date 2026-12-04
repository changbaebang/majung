// 오류: 인터페이스 메서드를 만들지 않음
// 레벨 7
// 마중: 9:7 check M-ABSTRACT-001: Square은(는) Shape의 area을(를) 만들어야 해요. override fun area(...) { ... }을 더해 주세요.
// Kotlin: class 'Square' is not abstract and does not implement abstract member 'area'.
interface Shape {
    fun area(): Double
}

class Square(val side: Double) : Shape

fun main() {
}
