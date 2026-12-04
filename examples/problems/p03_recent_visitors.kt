// 문제: 최근 손님 세기
// 레벨 8 · 자료구조: 큐 · 마중 자료구조: Queue
// 비슷한 유형: LeetCode 933. Number of Recent Calls
//
// 놀이기구에 손님이 올 때마다 도착 시각(분)이 주어져요. 시각은 점점 커져요.
// 손님이 올 때마다 "지금부터 5분 전까지(5분 전 포함) 온 손님 수"를 알려 주세요.
//
// 생각해 보기: 오래된 손님은 먼저 빠지고 새 손님은 뒤에 붙어요.

// 마중 Queue를 이어받아, 정해진 시간(window)보다 오래된 손님을 내보내는 큐예요.
class RecentCounter(private val window: Int) : Queue<Int>() {
    fun visit(time: Int): Int {
        enqueue(time)
        while (front() < time - window) {
            dequeue()
        }
        return size()
    }
}

fun main() {
    val counter = RecentCounter(5)
    val result = mutableListOf<Int>()
    for (t in listOf(1, 5, 11, 12, 20)) {
        result.add(counter.visit(t))
    }
    println(result)
}

// 출력:
// [1, 2, 1, 2, 1]
