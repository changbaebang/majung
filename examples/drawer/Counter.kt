// 레벨 8: 서랍 — 세는 표
// 표(Table)를 이어받아, 키마다 몇 번 나왔는지 세요.

open class Counter<K> : Table<K, Int>() {
    open fun add(key: K) {
        put(key, countOf(key) + 1)
    }

    fun countOf(key: K): Int {
        return getOr(key, 0)
    }
}
