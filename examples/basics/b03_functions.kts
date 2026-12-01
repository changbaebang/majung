// 레벨 3: 함수

fun square(x: Int): Int {
    return x * x
}

fun isEven(x: Int): Boolean {
    return x % 2 == 0
}

fun grade(score: Int): String {
    return when {
        score >= 90 -> "A"
        score >= 80 -> "B"
        else -> "C"
    }
}

// 재귀: 함수가 자기 자신을 불러요. 멈추는 조건이 꼭 있어야 해요.
fun factorial(n: Int): Int {
    if (n <= 1) {
        return 1
    }
    return n * factorial(n - 1)
}

println(square(7))
println(isEven(10))
println(grade(72))
println(factorial(5))

// 출력:
// 49
// true
// C
// 120
