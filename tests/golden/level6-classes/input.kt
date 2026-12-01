// 레벨 6
open class Shape(val name: String) {
    protected var drawn = 0

    open fun area(): Double {
        return 0.0
    }

    fun draw(): String {
        drawn += 1
        return "$name ${area()}"
    }

    override fun toString(): String {
        return "$name(${drawn}번 그림)"
    }
}

class Square(private val side: Double) : Shape("정사각형") {
    override fun area(): Double {
        return side * side
    }
}

class Circle(r: Double) : Shape("원") {
    private val radius = r

    override fun area(): Double {
        return 3.0 * radius * radius
    }

    fun twice(): String {
        return super.toString() + "/" + this.draw()
    }
}

fun main() {
    val shapes = listOf(Square(2.0), Circle(1.0))
    for (s in shapes) {
        println(s.draw())
    }
    val c = Circle(2.0)
    println(c.twice())
    println(shapes)
}
