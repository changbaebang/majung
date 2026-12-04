// 마중 Grid ↔ Kotlin MutableList<MutableList<T>>
// rows줄 cols칸의 격자예요. 처음에는 모든 칸이 fill이에요.
open class Grid<T>(val rows: Int, val cols: Int, fill: T) {
    protected val items = MutableList(rows) { MutableList(cols) { fill } }

    open fun get(r: Int, c: Int): T { return items[r][c] }              // get = items[r][c]
    open fun set(r: Int, c: Int, value: T) { items[r][c] = value }      // set = items[r][c] = value
    open fun inside(r: Int, c: Int): Boolean { return r >= 0 && r < rows && c >= 0 && c < cols }
    open fun size(): Int { return rows * cols }
    open fun isEmpty(): Boolean { return size() == 0 }
    override fun toString(): String { return "$items" }
}
