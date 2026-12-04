// 문제: 괄호 짝 맞추기
// 레벨 8 · 자료구조: 스택 · 마중 자료구조: Stack
// 비슷한 유형: LeetCode 20. Valid Parentheses
//
// 수식에 (), [], {} 괄호가 섞여 있어요.
// 모든 괄호가 알맞은 짝으로 열리고 닫히면 true, 아니면 false를 돌려주세요.
// 괄호가 아닌 글자는 무시해요.
//
// 생각해 보기: 가장 최근에 열린 괄호가 가장 먼저 닫혀야 해요.
// "가장 최근 것이 먼저"인 자료구조는 무엇일까요?

// 마중 Stack을 이어받아, 닫는 괄호가 오면 짝을 맞춰 보고 꺼내는 스택을 만들어요.
class BracketStack : Stack<Char>() {
    // 닫는 괄호 c가 맨 위의 여는 괄호와 짝이면 그 괄호를 꺼내고 true를 돌려줘요.
    fun closes(c: Char): Boolean {
        if (isEmpty() || top() != openerOf(c)) {
            return false
        }
        pop()
        return true
    }
}

fun openerOf(close: Char): Char {
    return when (close) {
        ')' -> '('
        ']' -> '['
        else -> '{'
    }
}

fun isBalanced(s: String): Boolean {
    val stack = BracketStack()
    for (c in s) {
        if (c == '(' || c == '[' || c == '{') {
            stack.push(c)
        } else if (c == ')' || c == ']' || c == '}') {
            if (!stack.closes(c)) {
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
