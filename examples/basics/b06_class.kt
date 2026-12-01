// 레벨 5: main과 클래스
// 여기서부터는 fun main()에서 프로그램이 시작해요.

class Student(val name: String, var score: Int) {
    fun addBonus(bonus: Int) {
        score += bonus
    }

    fun describe(): String {
        return "$name: ${score}점"
    }
}

// 컴포지션: ArrayDeque를 안에 품고, 스택에 필요한 기능만 밖으로 내놓아요.
class IntStack {
    private val items = ArrayDeque<Int>()

    fun push(x: Int) {
        items.addLast(x)
    }

    fun pop(): Int {
        return items.removeLast()
    }

    fun top(): Int {
        return items.last()
    }

    fun isEmpty(): Boolean {
        return items.isEmpty()
    }
}

fun main() {
    val s = Student("민지", 80)
    s.addBonus(5)
    println(s.describe())

    val stack = IntStack()
    stack.push(10)
    stack.push(20)
    println(stack.pop())
    println(stack.top())
    println(stack.isEmpty())
}

// 출력:
// 민지: 85점
// 20
// 10
// false
