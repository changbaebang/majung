// 문제: 미로 탈출 최단 거리
// 레벨 8 · 자료구조: 큐 (너비 우선 탐색, BFS) · 마중 자료구조: Queue, Grid
// 비슷한 유형: LeetCode 1926. Nearest Exit from Entrance in Maze
//
// 미로가 글자로 주어져요. S는 출발, E는 도착, #은 벽, .은 길이에요.
// 위, 아래, 왼쪽, 오른쪽으로 한 칸씩 움직일 수 있어요.
// 출발에서 도착까지 가장 적게 움직이는 횟수를 구하세요. 갈 수 없으면 -1이에요.
//
// 생각해 보기: 출발에서 1칸 거리인 곳을 모두 보고, 그다음 2칸 거리인 곳을 모두 보고…
// 가까운 곳부터 차례로 보려면 어떤 자료구조가 좋을까요?

class Pos(val row: Int, val col: Int)

// 마중 Grid를 이어받아, 출발에서 몇 번 움직여 닿았는지 적는 격자예요. 아직 안 간 칸은 -1이에요.
class DistanceGrid(rows: Int, cols: Int) : Grid<Int>(rows, cols, -1) {
    fun visited(r: Int, c: Int): Boolean {
        return get(r, c) != -1
    }
}

fun shortestPath(maze: List<String>): Int {
    val dist = DistanceGrid(maze.size, maze[0].length)
    var start = Pos(0, 0)
    for (r in 0 until dist.rows) {
        for (c in 0 until dist.cols) {
            if (maze[r][c] == 'S') {
                start = Pos(r, c)
            }
        }
    }

    val dRow = listOf(-1, 1, 0, 0)
    val dCol = listOf(0, 0, -1, 1)

    val queue = Queue<Pos>()
    queue.enqueue(start)
    dist.set(start.row, start.col, 0)

    while (!queue.isEmpty()) {
        val p = queue.dequeue()
        if (maze[p.row][p.col] == 'E') {
            return dist.get(p.row, p.col)
        }
        for (d in 0 until 4) {
            val nr = p.row + dRow[d]
            val nc = p.col + dCol[d]
            if (!dist.inside(nr, nc) || maze[nr][nc] == '#' || dist.visited(nr, nc)) {
                continue
            }
            dist.set(nr, nc, dist.get(p.row, p.col) + 1)
            queue.enqueue(Pos(nr, nc))
        }
    }
    return -1
}

fun main() {
    val maze = listOf(
        "S..#",
        "##.#",
        "....",
        ".##E"
    )
    println(shortestPath(maze))

    val blocked = listOf(
        "S#",
        "#E"
    )
    println(shortestPath(blocked))
}

// 출력:
// 6
// -1
