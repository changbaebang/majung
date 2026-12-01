// 레벨 6: 상속 — 합계를 아는 스택 (ELOS의 대표 예제)
// IntStack에 open을 붙여서 상속과 재정의를 허락해요.

open class IntStack {
    private val items = ArrayDeque<Int>()

    open fun push(x: Int) {
        items.addLast(x)
    }

    open fun pop(): Int {
        return items.removeLast()
    }

    fun top(): Int {
        return items.last()
    }

    fun isEmpty(): Boolean {
        return items.isEmpty()
    }
}

// 넣고 뺄 때마다 합계를 고쳐 두는 스택
class SumStack : IntStack() {
    var total = 0

    override fun push(x: Int) {
        total += x
        super.push(x)   // 원래 하던 일은 부모에게 맡겨요 (ELOS의 BASE)
    }

    override fun pop(): Int {
        val x = super.pop()
        total -= x
        return x
    }
}

fun main() {
    val s = SumStack()
    s.push(3)
    s.push(5)
    s.push(10)
    println(s.total)
    s.pop()
    println(s.total)
    println(s.top())
}

// 출력:
// 18
// 8
// 5
