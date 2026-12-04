// 문제: 딱 맞는 두 물건
// 레벨 8 · 자료구조: 맵 · 마중 자료구조: Table
// 비슷한 유형: LeetCode 1. Two Sum
//
// 매점 물건 가격 목록과 가진 돈이 주어져요.
// 서로 다른 두 물건을 골라 가격의 합이 가진 돈과 딱 맞게 하려고 해요.
// 두 물건의 번호를 작은 번호부터 담아 돌려주세요. 없으면 빈 목록을 돌려주세요.
//
// 생각해 보기: 두 번 겹친 반복문 대신, 지금까지 본 가격을 표에 적어 두면
// "나와 짝이 되는 가격을 본 적 있나?"를 한 번에 물어볼 수 있어요.

// 마중 Table을 이어받아, 가격 → 그 가격인 물건의 번호를 적어 두는 표예요.
class PriceBook : Table<Int, Int>() {
    // 가진 돈(money)을 맞추려면 price와 짝이 될 물건이 필요해요. 그 번호를, 없으면 -1을 돌려줘요.
    fun partnerOf(price: Int, money: Int): Int {
        return getOr(money - price, -1)
    }
}

fun findPair(prices: List<Int>, money: Int): List<Int> {
    val book = PriceBook()
    for (i in prices.indices) {
        val partner = book.partnerOf(prices[i], money)
        if (partner != -1) {
            return listOf(partner, i)
        }
        book.put(prices[i], i)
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
