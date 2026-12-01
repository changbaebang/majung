// 레벨 6: 상속 + 컴포지션 — 최댓값을 바로 아는 스택
// 스택 안을 다 뒤지지 않고도 지금까지의 최댓값을 바로 알려 줘요.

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

class MaxStack : IntStack() {
    // 최댓값 후보만 따로 쌓아 두는 두 번째 스택
    private val maxes = ArrayDeque<Int>()

    override fun push(x: Int) {
        if (maxes.isEmpty() || x >= maxes.last()) {
            maxes.addLast(x)
        }
        super.push(x)
    }

    override fun pop(): Int {
        val x = super.pop()
        if (x == maxes.last()) {
            maxes.removeLast()
        }
        return x
    }

    fun max(): Int {
        return maxes.last()
    }
}

fun main() {
    val s = MaxStack()
    s.push(3)
    s.push(1)
    s.push(5)
    s.push(5)
    s.push(2)
    println(s.max())
    s.pop()
    println(s.max())
    s.pop()
    println(s.max())
    s.pop()
    println(s.max())
}

// 출력:
// 5
// 5
// 5
// 3
