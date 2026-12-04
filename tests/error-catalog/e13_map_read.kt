// 오류: 맵에서 m[k]로 읽기 (레벨 8)
// 레벨 8
// 마중: 8:13 check M-LEVEL-005: 맵에서 m[k]로 값을 읽으면 키가 없을 때 null이 나와요. null은 레벨 9에서 배워요. 지금은 m.getOrDefault(k, 기본값)으로 읽어요.
// Kotlin: (받아들임)
fun main() {
    val m = mutableMapOf<String, Int>()
    m["a"] = 1
    println(m["a"])
}
