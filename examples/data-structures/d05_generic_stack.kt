// 레벨 8: 제네릭 — 무엇이든 담는 스택
// <T>는 "안에 담을 것의 종류"를 나중에 정하겠다는 표시예요.

open class Stack<T> {
    private val items = ArrayDeque<T>()

    open fun push(x: T) {
        items.addLast(x)
    }

    open fun pop(): T {
        return items.removeLast()
    }

    fun top(): T {
        return items.last()
    }

    fun isEmpty(): Boolean {
        return items.isEmpty()
    }
}

// 되돌리기 기능이 있는 그림판의 작업 기록
class History : Stack<String>() {
    override fun push(x: String) {
        println("기록: $x")
        super.push(x)
    }
}

fun main() {
    val words = Stack<String>()
    for (w in listOf("마중", "물을", "붓다")) {
        words.push(w)
    }
    val reversed = mutableListOf<String>()
    while (!words.isEmpty()) {
        reversed.add(words.pop())
    }
    println(reversed)

    val h = History()
    h.push("글쓰기")
    h.push("색칠")
    println("되돌리기: ${h.pop()}")
    println("지금 상태: ${h.top()}")
}

// 출력:
// [붓다, 물을, 마중]
// 기록: 글쓰기
// 기록: 색칠
// 되돌리기: 색칠
// 지금 상태: 글쓰기
