// 레벨 2: 비교, 논리, 범위, if 식 규칙
// 수업용이 아니라, 마중이 Kotlin과 같은 결과를 내는지 확인하는 예제예요.

// 비교: Int와 Double은 크기를 비교할 수 있어요. 문자와 문자열은 사전 순서예요.
println(3 < 3.5)
println(2.0 >= 2)
println('a' < 'b')
println("apple" < "banana")
println("kot" + "lin" == "kotlin")
println(0.1 + 0.2 == 0.3)
println(0.0 == -0.0)

// 논리: && 와 || 는 답이 정해지면 뒤를 계산하지 않아요.
val z: Int = 0
println(true || 1 / z == 0)
println(false && 1 / z == 0)
println(!(1 > 2) && 3 != 4)

// 범위
var a: String = ""
for (i in 1..10 step 4) {
    a += "$i,"
}
println(a)
var b: String = ""
for (i in 10 downTo 1 step 3) {
    b += "$i,"
}
println(b)
var c: String = ""
for (i in 0 until 3) {
    c += "$i,"
}
println(c)
for (i in 1..0) {
    println("안 나와요")
}

// 범위는 처음에 한 번만 계산해요.
var n: Int = 3
var count: Int = 0
for (i in 1..n) {
    n = 10
    count += 1
}
println(count)

// Int의 끝까지 가도 멈춰요.
var last: Int = 0
for (i in 2147483646..2147483647) {
    last = i
}
println(last)

// if는 값이 될 수 있어요. 블록이면 마지막 줄이 값이에요.
val x: Int = 7
val kind: String = if (x % 2 == 0) {
    "짝수"
} else if (x > 5) {
    println("큰 홀수예요")
    "큰 홀수"
} else {
    "작은 홀수"
}
println(kind)
val bigger: Int = if (x > 3) x else 3
println(bigger)

// 줄 맨 앞의 &&, ||와 다음 줄의 else는 앞 줄에 이어져요.
val ok: Boolean = x > 0
    && x < 10
println(ok)
if (x > 100) {
    println("안 나와요")
}
else {
    println("else가 다음 줄에 와도 돼요")
}

// while, break, continue
var k: Int = 0
var odd: Int = 0
while (true) {
    k += 1
    if (k > 9) break
    if (k % 2 == 0) continue
    odd += k
}
println(odd)

// 블록 안에서 만든 이름은 블록 밖에서 안 보여요. 같은 이름을 다시 쓸 수 있어요.
if (true) {
    val inside: Int = 1
    println(inside)
}
if (true) {
    val inside: Int = 2
    println(inside)
}

// 출력:
// true
// true
// true
// true
// true
// false
// true
// true
// false
// true
// 1,5,9,
// 10,7,4,1,
// 0,1,2,
// 3
// 2147483647
// 큰 홀수예요
// 큰 홀수
// 7
// true
// else가 다음 줄에 와도 돼요
// 25
// 1
// 2
