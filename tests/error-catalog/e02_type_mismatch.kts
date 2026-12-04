// 오류: 타입이 다른 값을 대입
// 레벨 1
// 마중: 6:9 check M-TYPE-001: count에는 Int(정수)을(를) 담아야 하는데 String(문자열)이(가) 왔어요.
// Kotlin: assignment type mismatch: actual type is 'kotlin.String', but 'kotlin.Int' was expected.
var count: Int = 3
count = "많이"
