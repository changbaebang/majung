// 오류: val에 다시 대입
// 레벨 1
// 마중: 6:1 check M-VAL-001: count은(는) val이라 한 번 정하면 바꿀 수 없어요. 바꾸려면 처음 만들 때 var로 만들어요.
// Kotlin: 'val' cannot be reassigned.
val count: Int = 3
count = 4
