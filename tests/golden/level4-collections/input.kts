// 레벨 4
fun isBalanced(text: String): Boolean {
    val stack: ArrayDeque<Char> = ArrayDeque()
    for (c in text) {
        if (c == '(') {
            stack.addLast(c)
        } else if (c == ')') {
            if (stack.isEmpty()) return false
            stack.removeLast()
        }
    }
    return stack.isEmpty()
}

val queue: ArrayDeque<String> = ArrayDeque()
queue.addLast("민지")
queue.addLast("서준")
println("${queue.removeFirst()} 차례, 남은 사람 ${queue.size}명")

val scores: MutableList<Int> = mutableListOf(70, 85)
scores[0] += 5
for (i in scores.indices) {
    println("$i: ${scores[i]}")
}
val words: List<String> = "c a b".split(" ")
println(words.sorted() == listOf("a", "b", "c"))
val grid: List<List<Int>> = listOf(listOf(1), listOf())
println(grid)
println(isBalanced("(a(b))") && !isBalanced(")("))
println(maxOf("12".toInt(), scores.last()))
