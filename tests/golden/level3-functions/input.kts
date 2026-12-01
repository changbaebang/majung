// 레벨 3
fun gcd(a: Int, b: Int): Int {
    if (b == 0) return a
    return gcd(b, a % b)
}

fun grade(score: Int): String {
    return when {
        score >= 90 -> "A"
        score >= 80 -> "B"
        else -> "C"
    }
}

fun report(name: String, score: Int) {
    if (score < 0) {
        println("$name: 점수가 없어요")
        return
    }
    println("$name: ${grade(score)}")
}

println(gcd(48, 18))
report("민지", 85)
report("서준", -1)
when (gcd(12, 8) % 3) {
    0 -> println("나누어떨어져요")
    1, 2 -> {
        val left: Int = gcd(12, 8) % 3
        println("나머지 $left")
    }
}
