// 오류: 레벨 밖 문법
// 레벨 5
// Kotlin: (받아들임)
open class A {
    open fun f(): Int {
        return 1
    }
}

fun main() {
    println(A().f())
}
