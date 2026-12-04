// 오류: Kotlin 컬렉션을 바로 쓰기 (레벨 8)
// 레벨 8
// 마중: 6:13 check M-API-002: mutableMapOf은(는) 마중 자료구조가 안에 품은 Kotlin 컬렉션이에요. 마중 자료구조 Table이나 Counter를 써요.
// Kotlin: (받아들임)
fun main() {
    val m = mutableMapOf<String, Int>()
    m["a"] = 1
    println(m)
}
