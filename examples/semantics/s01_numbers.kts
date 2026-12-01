// 레벨 1: 숫자와 출력 규칙
// 수업용이 아니라, 마중이 Kotlin과 같은 결과를 내는지 확인하는 예제예요.

// Int는 약 21억까지만 담아요. 넘치면 반대쪽 끝으로 돌아가요.
val big: Int = 2147483647
println(big + 1)
val n: Int = 46341
println(n * n)

// 정수 나눗셈은 0 쪽으로 버려요. 나머지의 부호는 나누어지는 수를 따라요.
println(-7 / 2)
println(-7 % 2)
println(7 % -2)

// Double은 소수점이 늘 보이고, 아주 크거나 작으면 E를 써요.
println(10.0)
println(9999999.0)
println(10000000.0)
println(123456789.0)
println(0.001)
println(0.0001)
println(1.0 / 3)
println(0.1 + 0.2)
println(-0.0)
println(1.0 / 0)
println(3 + 0.5)

// Char, Boolean, 문자열 템플릿
val c: Char = 'k'
val flag: Boolean = false
println(c)
println(flag)
println("문자 $c, 참 ${true}, 계산 ${1.0 / 4}")
println("a" + 1 + 2)
print("줄을 ")
print("바꾸지 않아요")
println()
println("끝")

// 출력:
// -2147483648
// -2147479015
// -3
// -1
// 1
// 10.0
// 9999999.0
// 1.0E7
// 1.23456789E8
// 0.001
// 1.0E-4
// 0.3333333333333333
// 0.30000000000000004
// -0.0
// Infinity
// 3.5
// k
// false
// 문자 k, 참 true, 계산 0.25
// a12
// 줄을 바꾸지 않아요
// 끝
