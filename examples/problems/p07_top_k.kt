// 문제: 가장 많이 나온 것 k개
// 레벨 10 · 자료구조: 맵 + 람다로 정렬
// 비슷한 유형: LeetCode 347. Top K Frequent Elements
//
// 급식 설문에서 학생들이 좋아하는 과일을 하나씩 적었어요.
// 가장 많이 나온 과일 k개를 많은 순서대로 돌려주세요.
// 횟수가 같으면 먼저 나온 과일이 앞에 와요.

fun topK(words: List<String>, k: Int): List<String> {
    val count = mutableMapOf<String, Int>()
    for (w in words) {
        count[w] = count.getOrDefault(w, 0) + 1
    }
    return count.keys.sortedByDescending { count.getOrDefault(it, 0) }.take(k)
}

fun main() {
    val answers = listOf("사과", "배", "사과", "감", "배", "사과", "귤")
    println(topK(answers, 2))
    println(topK(answers, 3))
}

// 출력:
// [사과, 배]
// [사과, 배, 감]
