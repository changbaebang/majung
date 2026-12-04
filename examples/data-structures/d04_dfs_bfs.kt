// 레벨 7: 인터페이스와 다형성 — 같은 코드로 DFS와 BFS
// 탐색 코드는 그대로 두고, 담는 상자만 스택이냐 큐냐로 바꾸면
// 깊이 우선 탐색(DFS)과 너비 우선 탐색(BFS)이 돼요.

interface Container {
    fun add(x: Int)
    fun remove(): Int
    fun isEmpty(): Boolean
}

// 마중 Stack과 Queue를 안에 품어(컴포지션) 같은 모양(Container)으로 내놓아요.
class StackContainer : Container {
    private val items = Stack<Int>()

    override fun add(x: Int) {
        items.push(x)
    }

    override fun remove(): Int {
        return items.pop()
    }

    override fun isEmpty(): Boolean {
        return items.isEmpty()
    }
}

class QueueContainer : Container {
    private val items = Queue<Int>()

    override fun add(x: Int) {
        items.enqueue(x)
    }

    override fun remove(): Int {
        return items.dequeue()
    }

    override fun isEmpty(): Boolean {
        return items.isEmpty()
    }
}

fun search(graph: List<List<Int>>, start: Int, box: Container): List<Int> {
    val visited = mutableListOf<Boolean>()
    for (i in graph.indices) {
        visited.add(false)
    }

    val order = mutableListOf<Int>()
    box.add(start)
    while (!box.isEmpty()) {
        val v = box.remove()
        if (visited[v]) {
            continue
        }
        visited[v] = true
        order.add(v)
        for (w in graph[v]) {
            if (!visited[w]) {
                box.add(w)
            }
        }
    }
    return order
}

fun main() {
    // 0 → 1, 2
    // 1 → 3
    // 2 → 3, 4
    // 3 → 5
    // 4 → 5
    val graph = listOf(
        listOf(1, 2),
        listOf(3),
        listOf(3, 4),
        listOf(5),
        listOf(5),
        listOf<Int>()
    )
    println("DFS: ${search(graph, 0, StackContainer())}")
    println("BFS: ${search(graph, 0, QueueContainer())}")
}

// 출력:
// DFS: [0, 2, 4, 5, 3, 1]
// BFS: [0, 1, 2, 3, 4, 5]
