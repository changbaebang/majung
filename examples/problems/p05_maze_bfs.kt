// 문제: 미로 탈출 최단 거리
// 레벨 5 · 자료구조: 큐 (너비 우선 탐색, BFS)
// 비슷한 유형: LeetCode 1926. Nearest Exit from Entrance in Maze
//
// 미로가 글자로 주어져요. S는 출발, E는 도착, #은 벽, .은 길이에요.
// 위, 아래, 왼쪽, 오른쪽으로 한 칸씩 움직일 수 있어요.
// 출발에서 도착까지 가장 적게 움직이는 횟수를 구하세요. 갈 수 없으면 -1이에요.
//
// 생각해 보기: 출발에서 1칸 거리인 곳을 모두 보고, 그다음 2칸 거리인 곳을 모두 보고…
// 가까운 곳부터 차례로 보려면 어떤 자료구조가 좋을까요?

class Pos(val row: Int, val col: Int)

fun shortestPath(maze: List<String>): Int {
    val rows = maze.size
    val cols = maze[0].length

    // 거리 표: 아직 안 간 칸은 -1
    val dist = mutableListOf<MutableList<Int>>()
    var start = Pos(0, 0)
    for (r in 0 until rows) {
        val line = mutableListOf<Int>()
        for (c in 0 until cols) {
            line.add(-1)
            if (maze[r][c] == 'S') {
                start = Pos(r, c)
            }
        }
        dist.add(line)
    }

    val dRow = listOf(-1, 1, 0, 0)
    val dCol = listOf(0, 0, -1, 1)

    val queue = ArrayDeque<Pos>()
    queue.addLast(start)
    dist[start.row][start.col] = 0

    while (queue.isNotEmpty()) {
        val p = queue.removeFirst()
        if (maze[p.row][p.col] == 'E') {
            return dist[p.row][p.col]
        }
        for (d in 0 until 4) {
            val nr = p.row + dRow[d]
            val nc = p.col + dCol[d]
            if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) {
                continue
            }
            if (maze[nr][nc] == '#' || dist[nr][nc] != -1) {
                continue
            }
            dist[nr][nc] = dist[p.row][p.col] + 1
            queue.addLast(Pos(nr, nc))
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
