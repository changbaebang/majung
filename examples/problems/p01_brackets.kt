// 문제: 괄호 짝 맞추기
// 레벨 5 · 자료구조: 스택
// 비슷한 유형: LeetCode 20. Valid Parentheses
//
// 수식에 (), [], {} 괄호가 섞여 있어요.
// 모든 괄호가 알맞은 짝으로 열리고 닫히면 true, 아니면 false를 돌려주세요.
// 괄호가 아닌 글자는 무시해요.
//
// 생각해 보기: 가장 최근에 열린 괄호가 가장 먼저 닫혀야 해요.
// "가장 최근 것이 먼저"인 자료구조는 무엇일까요?

fun isBalanced(s: String): Boolean {
    val stack = ArrayDeque<Char>()
    for (c in s) {
        if (c == '(' || c == '[' || c == '{') {
            stack.addLast(c)
        } else if (c == ')' || c == ']' || c == '}') {
            if (stack.isEmpty()) {
                return false
            }
            val top = stack.removeLast()
            if (c == ')' && top != '(') {
                return false
            }
            if (c == ']' && top != '[') {
                return false
            }
            if (c == '}' && top != '{') {
                return false
            }
        }
    }
    return stack.isEmpty()
}

fun main() {
    println(isBalanced("(a + b) * [c - d]"))
    println(isBalanced("{[()]}"))
    println(isBalanced("{[}]"))
    println(isBalanced("(("))
    println(isBalanced("))"))
}

// 출력:
// true
// true
// false
// false
// false
