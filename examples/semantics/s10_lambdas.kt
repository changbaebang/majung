// 레벨 10: 람다와 PriorityQueue
// 수업용이 아니라, 마중이 Kotlin과 같은 결과를 내는지 확인하는 예제예요.

import java.util.PriorityQueue

class Job(val name: String, val rank: Int)

fun main() {
    val nums = listOf(4, -1, 7, 0, 7, 2)
    println(nums.filter { it > 0 })
    println(nums.map { x -> x * x })
    println(nums.any { it < 0 })
    println(nums.all { it < 10 })
    println(nums.count { it == 7 })
    println(nums.count())
    println(nums.sumOf { it })
    println(nums.sumOf { it * 0.5 })
    println(listOf(2147483647, 1).sumOf { it })
    println(listOf<Int>().sumOf { it })
    println(nums.take(3))
    println(nums.take(0))
    println(nums.take(10))

    var total = 0
    nums.forEach { total += it }
    println(total)
    repeat(3) {
        print(it)
    }
    println()

    // 기준이 같으면 원래 차례를 지켜요.
    val words = listOf("bb", "a", "ccc", "dd", "e")
    println(words.sortedBy { it.length })
    println(words.sortedByDescending { it.length })
    println(listOf(1.0, -0.0, 0.0, -1.0).sortedBy { it })

    val counts = nums.map { a -> nums.count { it == a } }
    println(counts)
    val set = mutableSetOf(3, 1, 2)
    println(set.filter { it != 1 }.map { it * 10 })
    println(set.sortedBy { -it })

    // 우선순위가 같은 것들이 나오는 차례는 Java의 힙이 정해요.
    val jobs = listOf(Job("가", 2), Job("나", 1), Job("다", 2), Job("라", 1), Job("마", 2))
    val q = PriorityQueue<Job>(compareBy<Job> { it.rank })
    for (j in jobs) {
        q.add(j)
    }
    println(q.size)
    println(q.peek().name)
    var order = ""
    while (q.isNotEmpty()) {
        order += q.poll().name
    }
    println(order)
    println(q.poll()?.name)
    println(q.isEmpty())

    val ints = PriorityQueue<Int>()
    for (x in listOf(5, 1, 4, 1, 3)) {
        ints.add(x)
    }
    var line = ""
    while (ints.isNotEmpty()) {
        line += "${ints.poll()},"
    }
    println(line)
}

// 출력:
// [4, 7, 7, 2]
// [16, 1, 49, 0, 49, 4]
// true
// true
// 2
// 6
// 19
// 9.5
// -2147483648
// 0
// [4, -1, 7]
// []
// [4, -1, 7, 0, 7, 2]
// 19
// 012
// [a, e, bb, dd, ccc]
// [ccc, bb, dd, a, e]
// [-1.0, -0.0, 0.0, 1.0]
// [1, 1, 2, 1, 2, 1]
// [30, 20]
// [3, 2, 1]
// 5
// 나
// 나라가다마
// null
// true
// 1,1,3,4,5,
