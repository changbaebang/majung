// 레벨 8: 표와 세기 — 이름으로 찾기, 겹치지 않게 모으기
// 마중 Counter와 Table은 Kotlin으로 바꾸면 MutableMap에 연결돼요.

fun main() {
    val text = "사과 바나나 사과 포도 바나나 사과"
    val words = text.split(" ")

    // 세기: 단어마다 몇 번 나왔는지
    val count = Counter<String>()
    for (w in words) {
        count.add(w)
    }
    println(count)
    println(count.count("사과"))
    println(count.count("딸기") > 0)

    // 집합 대신 표: 같은 것은 한 번만 (본 적 있으면 true)
    val unique = Table<String, Boolean>()
    for (w in words) {
        unique.put(w, true)
    }
    println(unique.keys())
    println(unique.size())
    println(unique.has("포도"))
}

// 출력:
// {사과=3, 바나나=2, 포도=1}
// 3
// false
// [사과, 바나나, 포도]
// 3
// true
