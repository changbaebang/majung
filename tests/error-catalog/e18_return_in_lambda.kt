// 오류: 람다 안의 return
// 레벨 10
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
