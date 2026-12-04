// 오류: 맵에서 m[k]로 읽기 (레벨 8)
// 레벨 8
// Kotlin: (받아들임)
fun main() {
    val m = mutableMapOf<String, Int>()
    m["a"] = 1
    println(m["a"])
}
