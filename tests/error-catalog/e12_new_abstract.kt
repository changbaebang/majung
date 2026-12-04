// 오류: 추상 클래스를 바로 만들기
// 레벨 7
// 마중: 10:13 check M-ABSTRACT-002: Animal은(는) abstract class라 바로 만들 수 없어요. Animal을(를) 이어받은 클래스로 만들어요.
// Kotlin: cannot create an instance of an abstract class.
abstract class Animal {
    abstract fun sound(): String
}

fun main() {
    val a = Animal()
}
