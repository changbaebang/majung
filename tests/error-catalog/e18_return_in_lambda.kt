// 오류: 람다 안의 return
// 레벨 10
// 마중: 8:13 check M-LAMBDA-003: 람다 안에서는 return을 쓰지 않아요. 람다는 마지막 줄의 값을 돌려줘요.
// Kotlin: (받아들임)
fun firstBig(xs: List<Int>): Int {
    xs.forEach {
        if (it > 10) {
            return it
        }
    }
    return -1
}

fun main() {
    println(firstBig(listOf(3, 12)))
}
