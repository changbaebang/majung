// 레벨 6: 클래스와 상속 규칙
// 수업용이 아니라, 마중이 Kotlin과 같은 결과를 내는지 확인하는 예제예요.

// 생성자 매개변수(start)는 프로퍼티의 처음 값을 정할 때 쓸 수 있어요.
open class Counter(start: Int) {
    var count = start * 10
    private val label = "기본"

    open fun step(): Int {
        return 1
    }

    // 부모의 메서드가 step()을 부르면, 자식이 다시 정의한 step()이 불려요.
    fun tick() {
        count += step()
    }

    fun describe(): String {
        return "$label $count"
    }
}

// 부모에게 넘기는 값도 계산할 수 있어요. private 이름은 부모와 자식이 따로 가져요.
class FastCounter(start: Int) : Counter(start + 1) {
    private val label = "빠른"

    override fun step(): Int {
        return super.step() + 1
    }

    fun mine(): String {
        return label
    }
}

// toString을 다시 정의하면 출력하는 모양을 정할 수 있어요.
class Point(val x: Int, val y: Int) {
    override fun toString(): String {
        return "($x, $y)"
    }
}

// 프로퍼티는 위에서부터 차례로 만들어져요.
class Box(val width: Int) {
    val area = width * width
    var log = "넓이 $area"

    fun grow(by: Int) {
        log += ", +$by"
    }
}

fun main() {
    val c = Counter(1)
    c.tick()
    println(c.count)

    val f = FastCounter(1)
    f.tick()
    f.tick()
    println(f.count)
    println(f.describe())
    println(f.mine())

    // 부모 타입 변수에 담아도 자식의 step()이 불려요.
    val asParent: Counter = f
    asParent.tick()
    println(asParent.count)

    val p = Point(1, 2)
    println(p)
    println("점 $p")
    val same = p
    println(p == same)
    println(p == Point(1, 2))
    println(listOf(p, Point(3, 4)))

    val box = Box(3)
    box.grow(1)
    box.grow(2)
    println(box.log)
    println(box.area)

    // 서로 다른 자식 클래스를 함께 담으면 공통 부모의 목록이 돼요. if도 마찬가지예요.
    val counters = listOf(Counter(0), FastCounter(0))
    for (counter in counters) {
        counter.tick()
        println(counter.count)
    }
    val picked: Counter = if (box.area > 5) FastCounter(1) else Counter(1)
    picked.tick()
    println(picked.count)

    // .kt 파일에서는 아래쪽에서 만든 함수도 부를 수 있어요.
    println(helper(5))
}

fun helper(n: Int): Int {
    return n * 2
}

// 출력:
// 11
// 24
// 기본 24
// 빠른
// 26
// (1, 2)
// 점 (1, 2)
// true
// false
// [(1, 2), (3, 4)]
// 넓이 9, +1, +2
// 9
// 1
// 12
// 22
// 10
