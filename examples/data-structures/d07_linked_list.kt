// 레벨 9: 참조와 null — 연결 리스트
// 노드마다 값 하나와 "다음 노드"를 가리키는 화살표가 있어요.
// 다음 노드가 없으면 null이에요. 그래서 타입이 Node?(null일 수도 있는 Node)예요.

class Node(val value: Int, var next: Node?)

class LinkedList {
    private var head: Node? = null
    private var count = 0

    fun addFirst(x: Int) {
        head = Node(x, head)
        count += 1
    }

    fun addLast(x: Int) {
        val node = Node(x, null)
        val h = head
        if (h == null) {
            head = node
        } else {
            var cur = h
            var nxt = cur.next
            while (nxt != null) {
                cur = nxt
                nxt = cur.next
            }
            cur.next = node
        }
        count += 1
    }

    // 화살표 방향을 모두 뒤집어요.
    fun reverse() {
        var prev: Node? = null
        var cur = head
        while (cur != null) {
            val nxt = cur.next
            cur.next = prev
            prev = cur
            cur = nxt
        }
        head = prev
    }

    // ?.는 "null이 아니면", ?:는 "null이면 대신"이라는 뜻이에요.
    fun firstOr(defaultValue: Int): Int {
        return head?.value ?: defaultValue
    }

    fun size(): Int {
        return count
    }

    fun describe(): String {
        var result = ""
        var cur = head
        while (cur != null) {
            result += "${cur.value} -> "
            cur = cur.next
        }
        return result + "null"
    }
}

fun main() {
    val empty = LinkedList()
    println(empty.firstOr(-1))

    val list = LinkedList()
    list.addLast(1)
    list.addLast(2)
    list.addLast(3)
    list.addFirst(0)
    println(list.describe())
    println(list.size())

    list.reverse()
    println(list.describe())
    println(list.firstOr(-1))
}

// 출력:
// -1
// 0 -> 1 -> 2 -> 3 -> null
// 4
// 3 -> 2 -> 1 -> 0 -> null
// 3
