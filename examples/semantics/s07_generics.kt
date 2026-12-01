// 레벨 8: 제네릭, 맵, 집합, in 규칙
// 수업용이 아니라, 마중이 Kotlin과 같은 결과를 내는지 확인하는 예제예요.

// <T>는 "안에 담을 것의 종류"를 쓸 때 정해요.
open class Box<T>(private var item: T) {
    fun get(): T {
        return item
    }

    open fun put(x: T) {
        item = x
    }
}

// 자식도 제네릭일 수 있고, 부모에게 T를 그대로 넘겨요.
class Counted<T>(item: T) : Box<T>(item) {
    var puts = 0

    override fun put(x: T) {
        puts += 1
        super.put(x)
    }
}

class Pair2<A, B>(val first: A, val second: B)

// 제네릭 함수: T는 부를 때 넣은 값을 보고 정해져요.
fun <T> lastOf(xs: List<T>): T {
    return xs[xs.size - 1]
}

fun <T> swap(p: Pair2<T, T>): Pair2<T, T> {
    return Pair2(p.second, p.first)
}

fun main() {
    val b = Box(3)
    b.put(4)
    println(b.get())

    val c = Counted<String>("가")
    c.put("나")
    c.put("다")
    println(c.get() + " " + c.puts)

    println(lastOf(listOf(1.5, 2.5)))
    val p = swap(Pair2("a", "b"))
    println(p.first + p.second)

    // 맵: 넣은 순서를 기억해요. 같은 키에 다시 넣으면 값만 바뀌어요.
    val m = mutableMapOf<String, Int>()
    m["b"] = 2
    m["a"] = 1
    m["b"] = 3
    println(m)
    println(m.size)
    println(m.getOrDefault("z", 0))
    println(m.containsKey("a"))
    println(m.keys)
    println(m.values)
    m.remove("b")
    println(m)
    for (k in m.keys) {
        println(k)
    }
    val empty = mutableMapOf<Int, String>()
    println(empty)

    // 집합: 같은 값은 한 번만, 넣은 순서대로
    val s = mutableSetOf(3, 1, 3, 2)
    println(s)
    println(s.add(1))
    println(s.add(5))
    println(s.remove(3))
    println(s)

    // in과 !in
    println(2 in s)
    println(4 !in s)
    println("a" in listOf("a"))
    println("x" in m)
    println(mutableSetOf(1, 2) == mutableSetOf(2, 1))
    val m1 = mutableMapOf<String, Int>()
    m1["x"] = 1
    m1["y"] = 2
    val m2 = mutableMapOf<String, Int>()
    m2["y"] = 2
    m2["x"] = 1
    println(m1 == m2)

    // 범위와 in
    val grade = 85
    println(grade in 80..89)
    println(grade !in 0..59)
    when (grade) {
        in 90..100 -> println("A")
        in 80..89 -> println("B")
        else -> println("C")
    }
}

// 출력:
// 4
// 다 2
// 2.5
// ba
// {b=3, a=1}
// 2
// 0
// true
// [b, a]
// [3, 1]
// {a=1}
// a
// {}
// [3, 1, 2]
// false
// true
// true
// [1, 2, 5]
// true
// true
// true
// false
// true
// true
// true
// true
// B
