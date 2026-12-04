// 오류: 인터페이스를 바로 만들기
// 레벨 7
// 마중: 10:13 check M-ABSTRACT-002: Shape은(는) 인터페이스라 바로 만들 수 없어요. Shape을(를) 이어받은 클래스로 만들어요.
// Kotlin: interface 'interface Shape : Any' does not have constructors.
interface Shape {
    fun area(): Double
}

fun main() {
    val s = Shape()
}
