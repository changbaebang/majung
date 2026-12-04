// 레벨 8: 마중 자료구조 — 표와 세기
// Table은 키로 값을 찾고, Counter는 키마다 몇 번 나왔는지 세요.
// Kotlin으로 바꾸면 둘 다 MutableMap에 연결돼요.

fun main() {
    val price = Table<String, Int>()
    price.put("사과", 1200)
    price.put("배", 3000)
    price.put("사과", 1000)
    println(price)
    println(price.getOr("사과", 0))
    println(price.getOr("귤", 0))
    println(price.has("배"))
    price.remove("배")
    println(price.has("배"))
    println(price.keys())
    println(price.size())

    val words = "가 나 가 다 나 가".split(" ")
    val counter = Counter<String>()
    for (w in words) {
        counter.add(w)
    }
    println(counter)
    println(counter.count("가"))
    println(counter.count("라"))
    for (k in counter.keys()) {
        println("$k: ${counter.count(k)}")
    }

    // 집합 대신: 본 적 있는지 Table<K, Boolean>으로
    val seen = Table<Int, Boolean>()
    for (n in listOf(3, 1, 3, 2, 1)) {
        if (!seen.has(n)) {
            seen.put(n, true)
            println("처음: $n")
        }
    }
    println(seen.keys())
}

// 출력:
// {사과=1000, 배=3000}
// 1000
// 0
// true
// false
// [사과]
// 1
// {가=3, 나=2, 다=1}
// 3
// 0
// 가: 3
// 나: 2
// 다: 1
// 처음: 3
// 처음: 1
// 처음: 2
// [3, 1, 2]
