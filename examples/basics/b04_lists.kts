// 레벨 4: 목록 (MutableList)

val scores: MutableList<Int> = mutableListOf(70, 85, 90)
scores.add(65)
println(scores)
println(scores.size)
println(scores[1])

scores[0] = 75
scores.removeAt(3)
println(scores)

var total: Int = 0
for (s in scores) {
    total += s
}
println("평균: ${total / scores.size}")

for (i in scores.indices) {
    println("${i}번: ${scores[i]}")
}

// 문자열도 한 글자(Char)씩 돌 수 있어요.
val word: String = "kotlin"
var vowels: Int = 0
for (c in word) {
    if (c == 'a' || c == 'e' || c == 'i' || c == 'o' || c == 'u') {
        vowels += 1
    }
}
println("모음 개수: $vowels")

// 출력:
// [70, 85, 90, 65]
// 4
// 85
// [75, 85, 90]
// 평균: 83
// 0번: 75
// 1번: 85
// 2번: 90
// 모음 개수: 2
