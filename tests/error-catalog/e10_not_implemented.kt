// 오류: 인터페이스 메서드를 만들지 않음
// 레벨 7
// Kotlin: Class 'Square' is not abstract and does not implement abstract member:
interface Shape {
    fun area(): Double
}

class Square(val side: Double) : Shape

fun main() {
}
