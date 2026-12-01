// 레벨 2
val score: Int = 72
if (score >= 90) {
    println("A")
} else if (score >= 70
    && score < 80) {
    println("C")
}
else {
    println("F")
}

var total: Int = 0
var n: Int = 0
while (n < 20) {
    n += 1
    if (n % 3 == 0) continue
    if (n > 10 || !(total < 100)) break
    total += n
}
println("$n $total")

for (i in 1..3) print(i)
println()
for (i in 6 downTo 0 step 2) {
    val half: Int = i / 2
    print("$half ")
}
println()

val big: String = if (total > 30) "크다" else {
    println("작은 쪽")
    "작다"
}
println(big)
