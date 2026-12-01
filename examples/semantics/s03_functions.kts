// 레벨 3: 함수와 when 규칙
// 수업용이 아니라, 마중이 Kotlin과 같은 결과를 내는지 확인하는 예제예요.

fun twice(x: Int): Int {
    return x * 2
}

// 반환 타입을 쓰지 않으면 값을 돌려주지 않는 함수예요.
fun hello(name: String) {
    println("안녕, $name")
}

// 모든 갈래에서 return해요.
fun sign(n: Int): String {
    if (n > 0) {
        return "양수"
    } else if (n < 0) {
        return "음수"
    } else {
        return "영"
    }
}

// 재귀
fun sumTo(n: Int): Int {
    if (n == 0) return 0
    return n + sumTo(n - 1)
}

// 반복문 안에서 바로 return할 수 있어요.
fun firstDivisor(n: Int): Int {
    for (d in 2..n) {
        if (n % d == 0) return d
    }
    return n
}

// 값을 돌려주지 않는 함수도 return으로 일찍 끝낼 수 있어요.
fun countdown(from: Int) {
    var n: Int = from
    while (true) {
        if (n == 0) {
            println("발사!")
            return
        }
        println(n)
        n -= 1
    }
}

// when이 값이 되면 if처럼 return할 수 있어요.
fun season(month: Int): String {
    return when (month) {
        12, 1, 2 -> "겨울"
        3, 4, 5 -> "봄"
        6, 7, 8 -> "여름"
        else -> "가을"
    }
}

println(twice(21))
hello("마중")
println(sign(-5))
println(sign(0))
println(sumTo(1000))
println(firstDivisor(91))
countdown(2)
println(season(4))
println(season(10))

// 변수와 함수는 이름이 같아도 돼요.
val sumTo: Int = sumTo(3)
println(sumTo)

// when: 대상이 있으면 ==로 비교해요. 블록이면 마지막 줄이 값이에요.
val day: Int = 3
val kind: String = when (day) {
    1, 7 -> "주말"
    2, 3, 4, 5, 6 -> {
        println("평일 계산")
        "평일"
    }
    else -> "없는 날"
}
println(kind)

// 대상이 없으면 조건을 위에서부터 봐요. 문장으로 쓰면 else가 없어도 돼요.
val t: Int = 25
when {
    t >= 30 -> println("더워요")
    t >= 20 -> println("따뜻해요")
}
when {
    t >= 30 -> println("안 나와요")
}

// 대상은 한 번만 계산해요.
when (twice(2)) {
    4 -> println("4예요")
    8 -> println("안 나와요")
    else -> println("4가 아니에요")
}
val letter: String = when ('b') {
    'a' -> "에이"
    'b' -> "비"
    else -> "?"
}
println(letter)

// 출력:
// 42
// 안녕, 마중
// 음수
// 영
// 500500
// 7
// 2
// 1
// 발사!
// 봄
// 가을
// 6
// 평일 계산
// 평일
// 따뜻해요
// 4예요
// 비
