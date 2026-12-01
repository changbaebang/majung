// 레벨 2: 조건과 반복

val score: Int = 85
if (score >= 90) {
    println("A")
} else if (score >= 80) {
    println("B")
} else {
    println("C")
}

var sum: Int = 0
for (i in 1..10) {
    sum += i
}
println("1부터 10까지 합: $sum")

// 3의 배수는 건너뛰고, 10을 넘으면 멈춰요.
var picked: Int = 0
for (i in 1..100) {
    if (i % 3 == 0) {
        continue
    }
    if (i > 10) {
        break
    }
    picked += i
}
println("고른 수의 합: $picked")

// 콜라츠 놀이: 짝수면 반으로, 홀수면 3배 하고 1을 더해요. 몇 번 만에 1이 될까요?
var n: Int = 6
var steps: Int = 0
while (n != 1) {
    if (n % 2 == 0) {
        n = n / 2
    } else {
        n = 3 * n + 1
    }
    steps += 1
}
println("6은 ${steps}번 만에 1이 돼요")

// 출력:
// B
// 1부터 10까지 합: 55
// 고른 수의 합: 37
// 6은 8번 만에 1이 돼요
