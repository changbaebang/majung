// 레벨 10: 람다와 진짜 Kotlin 스타일
// { it * 10 }처럼 이름 없는 작은 함수(람다)를 넘겨서 목록을 한 번에 다뤄요.
// 레벨 8에서 직접 만든 힙은 Kotlin(JVM)에서 PriorityQueue로 이미 준비되어 있어요.

import java.util.PriorityQueue

class Task(val name: String, val priority: Int)

fun main() {
    val nums = listOf(5, 3, 8, 1, 9, 2)
    println(nums.filter { it % 2 == 1 })
    println(nums.map { it * 10 })
    println(nums.sorted())
    println(nums.sortedDescending())
    println(nums.sumOf { it })

    val tasks = listOf(Task("숙제", 2), Task("게임", 5), Task("양치", 1))
    println(tasks.sortedBy { it.priority }.map { it.name })

    // 숫자가 작을수록 먼저 할 일
    val todo = PriorityQueue<Task>(compareBy<Task> { it.priority })
    for (t in tasks) {
        todo.add(t)
    }
    while (todo.isNotEmpty()) {
        println(todo.poll().name)
    }
}

// 출력:
// [5, 3, 1, 9]
// [50, 30, 80, 10, 90, 20]
// [1, 2, 3, 5, 8, 9]
// [9, 8, 5, 3, 2, 1]
// 28
// [양치, 숙제, 게임]
// 양치
// 숙제
// 게임
