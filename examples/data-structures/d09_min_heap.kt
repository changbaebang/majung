// 레벨 8: 힙 — 가장 작은 값을 늘 맨 앞에
// 리스트를 품고(컴포지션) 나무 모양 규칙을 지켜요.
// i번 칸의 자식은 2*i+1번, 2*i+2번 칸이고, 부모는 늘 자식보다 작거나 같아요.

class MinHeap {
    private val items = mutableListOf<Int>()

    fun add(x: Int) {
        items.add(x)
        var i = items.size - 1
        // 부모보다 작으면 위로 올라가요.
        while (i > 0) {
            val parent = (i - 1) / 2
            if (items[parent] <= items[i]) {
                break
            }
            swap(i, parent)
            i = parent
        }
    }

    fun poll(): Int {
        val top = items[0]
        val last = items.removeAt(items.size - 1)
        if (items.isNotEmpty()) {
            items[0] = last
            var i = 0
            // 자식 중 더 작은 쪽보다 크면 아래로 내려가요.
            while (true) {
                val left = 2 * i + 1
                val right = 2 * i + 2
                var smallest = i
                if (left < items.size && items[left] < items[smallest]) {
                    smallest = left
                }
                if (right < items.size && items[right] < items[smallest]) {
                    smallest = right
                }
                if (smallest == i) {
                    break
                }
                swap(i, smallest)
                i = smallest
            }
        }
        return top
    }

    fun isEmpty(): Boolean {
        return items.isEmpty()
    }

    private fun swap(a: Int, b: Int) {
        val t = items[a]
        items[a] = items[b]
        items[b] = t
    }
}

fun main() {
    val heap = MinHeap()
    for (x in listOf(5, 3, 8, 1, 9, 2)) {
        heap.add(x)
    }
    val sorted = mutableListOf<Int>()
    while (!heap.isEmpty()) {
        sorted.add(heap.poll())
    }
    println(sorted)
}

// 출력:
// [1, 2, 3, 5, 8, 9]
