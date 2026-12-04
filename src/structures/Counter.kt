// 마중 Counter ↔ Kotlin MutableMap<K, Int>
// 키마다 몇 번 나왔는지 세요. 키들은 처음 나온 차례를 기억해요.
open class Counter<K> {
    protected val items = mutableMapOf<K, Int>()

    open fun add(key: K) { items[key] = items.getOrDefault(key, 0) + 1 }        // add = 하나 더하기
    open fun count(key: K): Int { return items.getOrDefault(key, 0) }           // count = getOrDefault(key, 0)
    open fun keys(): List<K> {                                                   // keys = items.keys를 목록으로
        val result = mutableListOf<K>()
        for (key in items.keys) result.add(key)
        return result
    }
    open fun size(): Int { return items.size }
    open fun isEmpty(): Boolean { return items.isEmpty() }
    override fun toString(): String { return "$items" }
}
