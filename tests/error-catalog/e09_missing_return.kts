// 오류: 반환 타입 불일치
// 레벨 3
// 마중: 5:5 check M-FUN-001: sign은(는) Int(정수)을(를) 돌려주는 함수라, 끝나기 전에 꼭 return해야 해요.
// Kotlin: missing return statement.
fun sign(x: Int): Int {
    if (x > 0) {
        return 1
    }
}
