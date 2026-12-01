// 레벨 8: 맵과 집합을 도는 동안 바꾸기, in이 값을 계산하는 순서
// 수업용이 아니라, 마중이 Kotlin과 같은 결과를 내는지 확인하는 예제예요.

fun say(label: String, v: Int): Int {
    println(label)
    return v
}

fun listSay(): List<Int> {
    println("목록")
    return listOf(1, 2)
}

fun main() {
    // in은 오른쪽(범위, 목록)을 먼저 계산하고, 왼쪽 값을 그다음에 계산해요.
    println(say("값", 1) in say("시작", 0)..say("끝", 2))
    println(say("값", 5) !in say("시작", 0) until say("끝", 2))
    println(say("값", 1) in listSay())

    val m = mutableMapOf<String, Int>()
    m["a"] = 1
    m["b"] = 2
    // keys는 맵을 들여다보는 창이라, 맵이 바뀌면 같이 바뀌어요.
    val ks = m.keys
    m["c"] = 3
    println(ks)
    // 이미 있는 키의 값만 바꾸는 것은 도는 중에도 괜찮아요.
    for (k in m.keys) {
        m[k] = m.getOrDefault(k, 0) * 10
    }
    println(m)
    // 마지막 키를 돌 때 새 키를 넣으면 반복은 그냥 끝나요.
    for (k in m.keys) {
        if (k == "c") {
            m["d"] = 0
        }
        println(k)
    }
    println(m)
    println(m.values == m.values)

    val s = mutableSetOf(1, 2, 3)
    for (x in s) {
        if (x == 3) {
            s.add(4)
        }
    }
    println(s)
    // 이미 있는 값을 넣는 것은 집합을 바꾸는 것이 아니에요.
    for (x in s) {
        s.add(x)
    }
    println(s.size)

    // 집합과 맵은 Double을 상자에 담아 비교해요: 0.0과 -0.0은 달라요.
    val d = mutableSetOf(0.0)
    println(-0.0 in d)
    d.add(-0.0)
    println(d)
}

// 출력:
// 시작
// 끝
// 값
// true
// 시작
// 끝
// 값
// true
// 목록
// 값
// true
// [a, b, c]
// {a=10, b=20, c=30}
// a
// b
// c
// {a=10, b=20, c=30, d=0}
// true
// [1, 2, 3, 4]
// 4
// false
// [0.0, -0.0]
