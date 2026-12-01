// 레벨 4: ArrayDeque로 스택과 큐
// 양쪽 끝으로 넣고 뺄 수 있는 덱(ArrayDeque) 하나로 둘 다 만들 수 있어요.

// 스택: 넣은 쪽(뒤)에서 다시 꺼내요. 나중에 들어간 것이 먼저 나와요.
val stack: ArrayDeque<Int> = ArrayDeque()
stack.addLast(1)
stack.addLast(2)
stack.addLast(3)
println(stack.last())
println(stack.removeLast())
println(stack)

// 큐: 뒤로 넣고 앞에서 꺼내요. 먼저 줄 선 사람이 먼저 나가요.
val queue: ArrayDeque<String> = ArrayDeque()
queue.addLast("민지")
queue.addLast("서준")
queue.addLast("하린")
println(queue.removeFirst())
println(queue.first())
println(queue.size)
println(queue.isEmpty())

// 출력:
// 3
// 3
// [1, 2]
// 민지
// 서준
// 2
// false
