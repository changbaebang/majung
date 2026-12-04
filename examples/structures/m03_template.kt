// 레벨 6: 마중 자료구조를 틀로 쓰기 — 상속과 재정의
// ELOS의 S : TEMPLATE : STACK처럼, 마중 Stack을 이어받아 연산을 다시 정의해요.
// 안의 items는 protected라서 자식 클래스에서도 보여요.

class SumStack : Stack<Int>() {
    var sum = 0

    override fun push(x: Int) {
        sum += x
        super.push(x)
    }

    override fun pop(): Int {
        val x = super.pop()
        sum -= x
        return x
    }
}

// 맨 위만 보여 주는 대신, 맨 아래도 볼 수 있는 스택
class PeekStack : Stack<String>() {
    fun bottom(): String {
        return items.first()
    }
}

// 다형성: Stack<Int> 자리에 SumStack을 넘길 수 있어요.
fun fill(stack: Stack<Int>, n: Int) {
    for (i in 1..n) {
        stack.push(i)
    }
}

fun main() {
    val s = SumStack()
    fill(s, 4)
    println(s)
    println(s.sum)
    println(s.pop())
    println(s.sum)

    val p = PeekStack()
    p.push("가")
    p.push("나")
    p.push("다")
    println(p.bottom())
    println(p.top())
    println(p.size())
}

// 출력:
// [1, 2, 3, 4]
// 10
// 4
// 6
// 가
// 다
// 3
