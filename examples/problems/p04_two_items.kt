// 문제: 딱 맞는 두 물건
// 레벨 8 · 자료구조: 맵
// 비슷한 유형: LeetCode 1. Two Sum
//
// 매점 물건 가격 목록과 가진 돈이 주어져요.
// 서로 다른 두 물건을 골라 가격의 합이 가진 돈과 딱 맞게 하려고 해요.
// 두 물건의 번호를 작은 번호부터 담아 돌려주세요. 없으면 빈 목록을 돌려주세요.
//
// 생각해 보기: 두 번 겹친 반복문 대신, 지금까지 본 가격을 맵에 적어 두면
// "나와 짝이 되는 가격을 본 적 있나?"를 한 번에 물어볼 수 있어요.

fun findPair(prices: List<Int>, money: Int): List<Int> {
    val seen = mutableMapOf<Int, Int>()   // 가격 → 번호
    for (i in prices.indices) {
        val need = money - prices[i]
        if (seen.containsKey(need)) {
            return listOf(seen.getOrDefault(need, -1), i)
        }
        seen[prices[i]] = i
    }
    return listOf()
}

fun main() {
    val prices = listOf(700, 1500, 300, 1200, 900)
    println(findPair(prices, 2100))
    println(findPair(prices, 1000))
    println(findPair(prices, 50))
}

// 출력:
// [3, 4]
// [0, 2]
// []
