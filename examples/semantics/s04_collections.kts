// 레벨 4: 목록, 덱, 문자열 규칙
// 수업용이 아니라, 마중이 Kotlin과 같은 결과를 내는지 확인하는 예제예요.

// MutableList: add는 true를 돌려주고, removeAt은 뺀 값을 돌려줘요.
val a: MutableList<Int> = mutableListOf(3, 1, 2)
println(a)
println(a.add(5))
println(a.size)
println(a.removeAt(0))
println(a)
a[1] += 10
println(a)

// sorted는 새 목록을 만들고, 원래 목록은 그대로예요.
println(a.sorted())
println(a.sortedDescending())
println(a)
println(a.contains(12))
println(a.first())
println(a.last())
println(a.isEmpty())

// 빈 목록과 목록 안의 목록. 타입은 변수에 적은 것에서 알아내요.
val empty: List<String> = listOf()
println(empty)
println(empty.isNotEmpty())
val nested: List<List<Int>> = listOf(listOf(1, 2), listOf())
println(nested)

// Double 목록의 출력과 정렬. -0.0은 0.0보다 작아요.
val ds: List<Double> = listOf(1.0, 2.5, -0.0)
println(ds)
println(ds.sorted())

// 목록끼리 ==는 안에 든 값을 비교해요.
println(listOf(1, 2) == mutableListOf(1, 2))
println(listOf(0.0) == listOf(-0.0))
println(listOf("b", "a", "B").sorted())

// ArrayDeque: 양쪽 끝으로 넣고 빼요. 목록처럼 [i]와 add도 돼요.
val d: ArrayDeque<Int> = ArrayDeque()
d.addLast(1)
d.addLast(2)
d.addFirst(0)
println(d)
println(d.removeFirst())
println(d.removeLast())
println(d.first())
println(d[0])
d.add(7)
println(d)
println(d == listOf(1, 7))

// 문자열
val s: String = "a,bb,,c"
println(s.length)
println(s[2])
println(s.split(","))
println(s.split(",").size)
println("-42".toInt() + 1)
println("+7".toInt())
var vowels: String = ""
for (c in "kotlin") {
    if (c == 'o' || c == 'i') vowels += c
}
println(vowels)

// for로 목록 돌기, indices로 칸 번호 돌기
val xs: MutableList<Int> = mutableListOf(10, 20, 30)
var sum: Int = 0
for (x in xs) sum += x
println(sum)
for (i in xs.indices) {
    xs[i] = xs[i] * 2
}
println(xs)

// Kotlin의 목록은 for로 도는 중에 바뀌면 보통 멈추며 오류를 내지만,
// 끝에서 두 번째 차례에 하나를 빼면 오류 없이 그냥 끝나요.
val ys: MutableList<Int> = mutableListOf(1, 2, 3)
for (y in ys) {
    println(y)
    if (y == 2) ys.removeAt(0)
}
println(ys)

println(maxOf(3, 7))
println(minOf(2.5, -1.0))

// 출력:
// [3, 1, 2]
// true
// 4
// 3
// [1, 2, 5]
// [1, 12, 5]
// [1, 5, 12]
// [12, 5, 1]
// [1, 12, 5]
// true
// 1
// 5
// false
// []
// false
// [[1, 2], []]
// [1.0, 2.5, -0.0]
// [-0.0, 1.0, 2.5]
// true
// false
// [B, a, b]
// [0, 1, 2]
// 0
// 2
// 1
// 1
// [1, 7]
// true
// 7
// b
// [a, bb, , c]
// 4
// -41
// 7
// oi
// 60
// [20, 40, 60]
// 1
// 2
// [2, 3]
// 7
// -1.0
