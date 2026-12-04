// 오류: 추상 클래스를 바로 만들기
// 레벨 7
// Kotlin: Cannot create an instance of an abstract class.
abstract class Animal {
    abstract fun sound(): String
}

fun main() {
    val a = Animal()
}
