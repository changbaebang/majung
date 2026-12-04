// 레벨 6: 상속 — 합계를 아는 스택 (ELOS의 대표 예제)
// 마중 Stack은 연산이 모두 open이라 이어받아 재정의할 수 있어요 (ELOS의 TEMPLATE).

// 넣고 뺄 때마다 합계를 고쳐 두는 스택
class SumStack : Stack<Int>() {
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
