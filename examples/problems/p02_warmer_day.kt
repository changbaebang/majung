// 문제: 더 따뜻한 날까지 며칠?
// 레벨 5 · 자료구조: 스택 (단조 스택)
// 비슷한 유형: LeetCode 739. Daily Temperatures
//
// 매일의 기온이 순서대로 주어져요.
// 각 날마다 "며칠을 기다려야 오늘보다 따뜻한 날이 오는지"를 구하세요.
// 그런 날이 끝까지 없으면 0이에요.
//
// 생각해 보기: 아직 답을 못 찾은 날들을 쌓아 두었다가,
// 따뜻한 날이 오면 위에서부터 답을 정해 주면 어떨까요?

fun waitDays(temps: List<Int>): List<Int> {
    val answer = mutableListOf<Int>()
    for (i in temps.indices) {
        answer.add(0)
    }

    val waiting = ArrayDeque<Int>()   // 아직 답을 못 찾은 날의 번호
    for (i in temps.indices) {
        while (waiting.isNotEmpty() && temps[waiting.last()] < temps[i]) {
            val day = waiting.removeLast()
            answer[day] = i - day
        }
        waiting.addLast(i)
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
