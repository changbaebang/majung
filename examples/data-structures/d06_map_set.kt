// 레벨 8: 맵과 집합 — 이름으로 찾기, 겹치지 않게 모으기

fun main() {
    val text = "사과 바나나 사과 포도 바나나 사과"
    val words = text.split(" ")

    // 맵: 단어마다 몇 번 나왔는지 세기
    val count = mutableMapOf<String, Int>()
    for (w in words) {
        count[w] = count.getOrDefault(w, 0) + 1
    }
    println(count)
    println(count.getOrDefault("사과", 0))
    println(count.containsKey("딸기"))

    // 집합: 같은 것은 한 번만
    val unique = mutableSetOf<String>()
    for (w in words) {
        unique.add(w)
    }
    println(unique)
    println(unique.size)
    println("포도" in unique)
}

// 출력:
// {사과=3, 바나나=2, 포도=1}
// 3
// false
// [사과, 바나나, 포도]
// 3
// true
