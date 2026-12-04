// 오류: 조건에 = 사용
// 레벨 2
// 마중: 6:7 parse M-PARSE-013: 조건에서 같은지 물을 때는 ==를 써요. =는 변수에 값을 넣을 때 써요.
// Kotlin: only expressions are allowed in this context.
var x: Int = 1
if (x = 1) {
    println(x)
}
