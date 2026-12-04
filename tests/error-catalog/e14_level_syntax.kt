// 오류: 레벨 밖 문법
// 레벨 5
// 마중: 5:1 check M-LEVEL-003: open은(는) 레벨 6에서 배워요. 이 파일은 레벨 5이에요.
// Kotlin: (받아들임)
open class A {
    open fun f(): Int {
        return 1
    }
}

fun main() {
    println(A().f())
}
