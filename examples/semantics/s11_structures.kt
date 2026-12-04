// 레벨 10
// 마중 자료구조가 Kotlin 연결 클래스와 같게 도는지 확인 (D-109~D-121)
// 이 파일은 마중이 만든 Kotlin 파일(연결 클래스가 들어간 것)로 kotlinc에서 돈다.

class Box(val n: Int) {
    override fun toString(): String {
        return "Box($n)"
    }
}

fun main() {
    // 출력은 안에 품은 Kotlin 컬렉션 그대로, 원소의 toString으로
    val boxes = Stack<Box>()
    boxes.push(Box(1))
    boxes.push(Box(2))
    println(boxes)
    val nested = Stack<Stack<Int>>()
    val inner = Stack<Int>()
    inner.push(7)
    nested.push(inner)
    nested.push(Stack<Int>())
    println(nested)
    println("[$boxes]")

    // keys()는 그때의 목록이라 돌면서 지워도 된다
    val t = Table<String, Int>()
    t.put("a", 1)
    t.put("b", 2)
    t.put("c", 3)
    for (k in t.keys()) {
        if (k != "b") t.remove(k)
    }
    println(t)
    println(t.keys())

    // 다시 넣은 키는 처음 자리를 지킨다 (LinkedHashMap)
    val c = Counter<Char>()
    for (ch in "banana") c.add(ch)
    println(c)
    println(c.keys())

    // Grid의 칸은 서로 다른 줄이다
    val g = Grid<Int>(2, 2, 0)
    g.set(0, 1, 5)
    println(g)

    // 빈 Heap: poll과 peek은 null을 준다 (D-120). Int?나 타입을 적지 않은 String 변수에는 그대로 들어간다.
    val words = Heap<String>()
    println(words.top())
    var w = words.pop()
    println(w)
    w = "다시"
    println(w)
    val ints = Heap<Int>()
    val n: Int? = ints.pop()
    println(n == null)
    ints.push(3)
    val m: Int? = ints.pop()
    println(m)

    // 같은 기준이면 PriorityQueue의 차례 그대로
    val tie = Heap<Box>(compareBy { it.n / 10 })
    for (i in listOf(5, 3, 9, 1, 7)) tie.push(Box(i))
    var line = ""
    while (!tie.isEmpty()) line += "${tie.pop()} "
    println(line)
}

// 출력:
// [Box(1), Box(2)]
// [[7], []]
// [[Box(1), Box(2)]]
// {b=2}
// [b]
// {b=1, a=3, n=2}
// [b, a, n]
// [[0, 5], [0, 0]]
// null
// null
// 다시
// true
// 3
// Box(5) Box(7) Box(1) Box(9) Box(3) 
