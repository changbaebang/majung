// 레벨 9: null과 스마트 캐스트
// 수업용이 아니라, 마중이 Kotlin과 같은 결과를 내는지 확인하는 예제예요.

class Node(val value: Int, var next: Node?)

fun say(label: String, n: Node?): Node? {
    println(label)
    return n
}

fun find(xs: List<Int>, x: Int): Int? {
    for (i in xs.indices) {
        if (xs[i] == x) {
            return i
        }
    }
    return null
}

fun lengthOf(s: String?): Int {
    if (s == null) {
        return -1
    }
    return s.length
}

fun main() {
    val a: Int? = null
    val b: Int? = 1000
    val c: Int? = 1000
    println(a)
    println(b == c)
    println("값: $a, ${b}")
    val d: Double? = 2.0
    println(d)
    // Double?끼리 ==는 상자가 아니라 수로 비교할까요?
    val z: Double? = 0.0
    val nz: Double? = -0.0
    println(z == nz)
    val nan: Double? = 0.0 / 0.0
    println(nan == nan)

    println(find(listOf(3, 5, 7), 5))
    println(find(listOf(3, 5, 7), 4))
    println(find(listOf(3, 5, 7), 4) ?: -1)
    println(lengthOf(null))
    println(lengthOf("마중"))

    val head: Node? = Node(1, Node(2, null))
    println(head?.next?.value)
    println(head?.next?.next?.value)
    println(head?.next?.next?.value ?: 0)
    // ?.는 왼쪽이 null이면 오른쪽을 계산하지 않아요.
    println(say("왼쪽", null)?.next?.value)
    // ?:는 왼쪽이 null일 때만 오른쪽을 계산해요.
    println(say("왼쪽", head)?.value ?: say("오른쪽", null)?.value)

    var cur = head
    var total = 0
    while (cur != null) {
        total += cur.value
        cur = cur.next
    }
    println(total)

    val xs = listOf(1, null, 3)
    println(xs)
    var count = 0
    for (x in xs) {
        if (x != null && x > 1) {
            count += 1
        }
    }
    println(count)

    val m = mutableMapOf<String, Int>()
    m["a"] = 1
    println(m["a"])
    println(m["b"])
    println(m.get("a"))
    println(m.remove("a"))
    println(m.remove("a"))
    val n: Int? = m["b"]
    println(n == null)
    val maybe: String? = if (total > 0) "있음" else null
    println(maybe)
    when {
        maybe == null -> println("없음")
        else -> println(maybe.length)
    }
}

// 출력:
// null
// true
// 값: null, 1000
// 2.0
// true
// false
// 1
// null
// -1
// -1
// 2
// 2
// null
// 0
// 왼쪽
// null
// 왼쪽
// 1
// 3
// [1, null, 3]
// 1
// 1
// null
// 1
// 1
// null
// true
// 있음
// 2
