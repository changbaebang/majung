// 레벨 8: 서랍 — 표 (키 → 값)
// 키로 값을 찾아요. 키 하나에는 값이 하나만 있어요.
// 안에는 Kotlin의 MutableMap을 품고 있어요(컴포지션).

open class Table<K, V> {
    private val entries = mutableMapOf<K, V>()

    open fun put(key: K, value: V) {
        entries[key] = value
    }

    fun has(key: K): Boolean {
        return entries.containsKey(key)
    }

    fun getOr(key: K, otherwise: V): V {
        return entries.getOrDefault(key, otherwise)
    }

    // 키들을 넣은 차례대로 돌려줘요.
    fun keys(): List<K> {
        val result = mutableListOf<K>()
        for (k in entries.keys) {
            result.add(k)
        }
        return result
    }

    fun size(): Int {
        return entries.size
    }
}
