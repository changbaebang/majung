// 레벨 8
interface Named {
    fun name(): String
}

abstract class Animal(val legs: Int) : Named {
    abstract fun sound(): String
}

class Cat : Animal(4) {
    override fun name(): String {
        return "고양이"
    }

    override fun sound(): String {
        return "야옹"
    }
}

class Box<T>(private var item: T) {
    fun get(): T {
        return item
    }
}

fun <T> firstOf(xs: List<T>): T {
    return xs[0]
}

fun main() {
    val a: Animal = Cat()
    println(a.name() + " " + a.sound() + " " + a.legs)
    val b = Box(2.0)
    println(b.get())
    println(firstOf(listOf("가", "나")))
    val count = Counter<Char>()
    for (c in "banana") {
        count.add(c)
    }
    println(count)
    val seen = Table<Int, Boolean>()
    seen.put(1, true)
    println(seen.has(3) || count.count('n') > 0)
    when (a.legs) {
        in 0..2 -> println("두 발")
        !in 0..4 -> println("많은 발")
        else -> println("네 발")
    }
}
