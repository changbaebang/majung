// 레벨 8: 서랍 — 격자
// 줄(row)과 칸(col)으로 자리를 찾는 표예요. 미로, 지도, 바둑판에 써요.
// 안에는 Kotlin의 MutableList를 줄마다 하나씩 품고 있어요.

open class Grid<T>(val rows: Int, val cols: Int, fill: T) {
    private val cells = filledRows(rows, cols, fill)

    fun inside(r: Int, c: Int): Boolean {
        return r >= 0 && r < rows && c >= 0 && c < cols
    }

    fun get(r: Int, c: Int): T {
        return cells[r][c]
    }

    open fun set(r: Int, c: Int, value: T) {
        cells[r][c] = value
    }
}

// rows줄 cols칸을 모두 fill로 채운 표를 만들어요.
fun <T> filledRows(rows: Int, cols: Int, fill: T): MutableList<MutableList<T>> {
    val result = mutableListOf<MutableList<T>>()
    for (r in 0 until rows) {
        val line = mutableListOf<T>()
        for (c in 0 until cols) {
            line.add(fill)
        }
        result.add(line)
    }
    return result
}
