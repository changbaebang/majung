// 문제: 섬은 몇 개?
// 레벨 8 · 자료구조: 격자와 재귀 (깊이 우선 탐색, DFS) · 마중 자료구조: Grid
// 비슷한 유형: LeetCode 200. Number of Islands
//
// 지도가 글자로 주어져요. 1은 땅, 0은 바다예요.
// 위, 아래, 왼쪽, 오른쪽으로 붙어 있는 땅은 같은 섬이에요.
// 섬이 모두 몇 개인지 세어 보세요.
//
// 생각해 보기: 아직 안 가 본 땅을 찾으면 섬 하나를 찾은 거예요.
// 그 섬에 붙은 땅을 모두 "가 봤음"으로 칠해 두면 같은 섬을 두 번 세지 않아요.

// 마중 Grid를 이어받아, 가 본 땅을 칠해 두는 격자예요.
class VisitedGrid(rows: Int, cols: Int) : Grid<Boolean>(rows, cols, false) {
    // (r, c)에서 시작해 붙어 있는 땅을 모두 칠해요.
    fun paint(map: List<String>, r: Int, c: Int) {
        if (!inside(r, c)) {
            return
        }
        if (map[r][c] != '1' || get(r, c)) {
            return
        }
        set(r, c, true)
        paint(map, r - 1, c)
        paint(map, r + 1, c)
        paint(map, r, c - 1)
        paint(map, r, c + 1)
    }
}

fun countIslands(map: List<String>): Int {
    val visited = VisitedGrid(map.size, map[0].length)
    var islands = 0
    for (r in 0 until visited.rows) {
        for (c in 0 until visited.cols) {
            if (map[r][c] == '1' && !visited.get(r, c)) {
                islands += 1
                visited.paint(map, r, c)
            }
        }
    }
    return islands
}

fun main() {
    val map = listOf(
        "11000",
        "11010",
        "00100",
        "00011"
    )
    println(countIslands(map))
}

// 출력:
// 4
