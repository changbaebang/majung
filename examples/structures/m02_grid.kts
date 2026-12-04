// 레벨 4: 마중 자료구조 — 격자
// Grid는 줄과 칸이 있는 표예요. Kotlin으로 바꾸면 MutableList<MutableList<T>>에 연결돼요.

val board: Grid<Int> = Grid<Int>(3, 4, 0)
board.set(0, 0, 5)
board.set(2, 3, 7)
println(board)
println(board.get(2, 3))
println(board.rows)
println(board.cols)
println(board.inside(2, 3))
println(board.inside(3, 0))
println(board.inside(0, -1))

// 이웃 네 칸 중 격자 안에 있는 칸만 세기
val dr: List<Int> = listOf(-1, 1, 0, 0)
val dc: List<Int> = listOf(0, 0, -1, 1)
var count: Int = 0
for (i in 0 until 4) {
    if (board.inside(0 + dr[i], 0 + dc[i])) {
        count += 1
    }
}
println(count)

val marks: Grid<Char> = Grid<Char>(2, 2, '.')
marks.set(1, 0, '#')
println(marks)

// 출력:
// [[5, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 7]]
// 7
// 3
// 4
// true
// false
// false
// 2
// [[., .], [#, .]]
