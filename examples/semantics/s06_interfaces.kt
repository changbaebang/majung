// 레벨 7: 인터페이스와 추상 클래스 규칙
// 수업용이 아니라, 마중이 Kotlin과 같은 결과를 내는지 확인하는 예제예요.

// 인터페이스는 "이런 메서드가 있다"는 약속만 해요.
interface Shape {
    fun area(): Double
    fun name(): String
}

// 추상 클래스는 일부만 만들어 두고, 나머지(abstract)는 자식에게 맡겨요.
abstract class Base(val label: String) : Shape {
    override fun name(): String {
        return label
    }

    abstract fun sides(): Int

    fun describe(): String {
        return "${name()} ${sides()}변 ${area()}"
    }
}

class Rect(val w: Double, val h: Double) : Base("사각형") {
    override fun area(): Double {
        return w * h
    }

    override fun sides(): Int {
        return 4
    }
}

class Tri(val b: Double, val h: Double) : Base("삼각형") {
    override fun area(): Double {
        return b * h / 2
    }

    override fun sides(): Int {
        return 3
    }
}

interface Greeter {
    fun greet(): String
}

// 인터페이스는 여러 개를 함께 지킬 수 있어요.
class Robot : Greeter, Shape {
    override fun greet(): String {
        return "삐빅"
    }

    override fun area(): Double {
        return 1.0
    }

    override fun name(): String {
        return "로봇"
    }
}

fun total(shapes: List<Shape>): Double {
    var sum = 0.0
    for (s in shapes) {
        sum += s.area()
    }
    return sum
}

fun main() {
    val r = Rect(2.0, 3.0)
    val t = Tri(4.0, 3.0)
    println(r.describe())
    println(t.describe())

    val shapes: List<Shape> = listOf(r, t, Robot())
    println(total(shapes))

    val g: Greeter = Robot()
    println(g.greet())

    // 같은 부모를 가진 객체들은 그 부모의 목록이 돼요.
    val bases = listOf(r, t)
    for (b in bases) {
        println(b.sides())
    }

    val picked: Shape = if (r.area() > 5.0) r else Robot()
    println(picked.name())
}

// 출력:
// 사각형 4변 6.0
// 삼각형 3변 6.0
// 13.0
// 삐빅
// 4
// 3
// 사각형
