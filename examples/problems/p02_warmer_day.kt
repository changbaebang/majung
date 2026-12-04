// 문제: 더 따뜻한 날까지 며칠?
// 레벨 8 · 자료구조: 스택 (단조 스택) · 마중 자료구조: Stack
// 비슷한 유형: LeetCode 739. Daily Temperatures
//
// 매일의 기온이 순서대로 주어져요.
// 각 날마다 "며칠을 기다려야 오늘보다 따뜻한 날이 오는지"를 구하세요.
// 그런 날이 끝까지 없으면 0이에요.
//
// 생각해 보기: 아직 답을 못 찾은 날들을 쌓아 두었다가,
// 따뜻한 날이 오면 위에서부터 답을 정해 주면 어떨까요?

// 마중 Stack을 이어받아, 아직 답을 못 찾은 날의 번호를 쌓아 두는 스택이에요.
class WaitingDays(private val temps: List<Int>) : Stack<Int>() {
    // 오늘(today)보다 추운 날을 위에서부터 꺼내 며칠 기다렸는지 적고, 오늘을 쌓아요.
    fun arrive(today: Int, answer: MutableList<Int>) {
        while (!isEmpty() && temps[top()] < temps[today]) {
            val day = pop()
            answer[day] = today - day
        }
        push(today)
    }
}

fun waitDays(temps: List<Int>): List<Int> {
    val answer = mutableListOf<Int>()
    for (i in temps.indices) {
        answer.add(0)
    }
    val waiting = WaitingDays(temps)
    for (i in temps.indices) {
        waiting.arrive(i, answer)
    }
    return answer
}

fun main() {
    println(waitDays(listOf(23, 24, 22, 21, 25, 26, 24)))
    println(waitDays(listOf(30, 20, 10)))
}

// 출력:
// [1, 3, 2, 1, 1, 0, 0]
// [0, 0, 0]
