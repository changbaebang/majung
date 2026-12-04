// 문제: 가장 많이 나온 것 k개
// 레벨 10 · 자료구조: 맵 + 람다로 정렬 · 마중 자료구조: Counter
// 비슷한 유형: LeetCode 347. Top K Frequent Elements
//
// 급식 설문에서 학생들이 좋아하는 과일을 하나씩 적었어요.
// 가장 많이 나온 과일 k개를 많은 순서대로 돌려주세요.
// 횟수가 같으면 먼저 나온 과일이 앞에 와요.

// 마중 Counter를 이어받아, 많이 나온 것부터 k개를 골라 주는 세는 표예요.
class WordCounter : Counter<String>() {
    // 횟수가 같으면 먼저 나온 것이 앞에 와요(sortedByDescending은 차례를 지켜요).
    fun top(k: Int): List<String> {
        return keys().sortedByDescending { count(it) }.take(k)
    }
}

fun topK(words: List<String>, k: Int): List<String> {
    val counter = WordCounter()
    for (w in words) {
        counter.add(w)
    }
    return counter.top(k)
}

fun main() {
    val answers = listOf("사과", "배", "사과", "감", "배", "사과", "귤")
    println(topK(answers, 2))
    println(topK(answers, 3))
}

// 출력:
// [사과, 배]
// [사과, 배, 감]
