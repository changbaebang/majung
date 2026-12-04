// 마중 Table ↔ Kotlin MutableMap
// 키로 값을 찾아요. 키들은 넣은 차례를 기억해요.
open class Table<K, V> {
    protected val items = mutableMapOf<K, V>()

    open fun put(key: K, value: V) { items[key] = value }                       // put = items[key] = value
    open fun getOr(key: K, otherwise: V): V { return items.getOrDefault(key, otherwise) } // getOr = getOrDefault
    open fun has(key: K): Boolean { return items.containsKey(key) }             // has = containsKey
    open fun remove(key: K) { items.remove(key) }
    open fun keys(): List<K> {                                                   // keys = items.keys를 목록으로
        val result = mutableListOf<K>()
        for (key in items.keys) result.add(key)
        return result
    }
    open fun size(): Int { return items.size }
    open fun isEmpty(): Boolean { return items.isEmpty() }
    override fun toString(): String { return "$items" }
}
