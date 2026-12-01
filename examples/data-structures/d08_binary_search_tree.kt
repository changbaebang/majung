// 레벨 9: 이진 탐색 트리
// 왼쪽에는 나보다 작은 값, 오른쪽에는 나보다 크거나 같은 값을 둬요.
// 그러면 찾을 때마다 절반씩 버릴 수 있어요.

class TreeNode(val value: Int) {
    var left: TreeNode? = null
    var right: TreeNode? = null
}

class BinarySearchTree {
    private var root: TreeNode? = null

    fun insert(x: Int) {
        root = insertAt(root, x)
    }

    private fun insertAt(node: TreeNode?, x: Int): TreeNode {
        if (node == null) {
            return TreeNode(x)
        }
        if (x < node.value) {
            node.left = insertAt(node.left, x)
        } else {
            node.right = insertAt(node.right, x)
        }
        return node
    }

    fun has(x: Int): Boolean {
        var cur = root
        while (cur != null) {
            if (x == cur.value) {
                return true
            }
            if (x < cur.value) {
                cur = cur.left
            } else {
                cur = cur.right
            }
        }
        return false
    }

    // 중위 순회: 왼쪽 → 나 → 오른쪽. 작은 값부터 차례로 나와요.
    fun inorder(): List<Int> {
        val result = mutableListOf<Int>()
        visit(root, result)
        return result
    }

    private fun visit(node: TreeNode?, result: MutableList<Int>) {
        if (node == null) {
            return
        }
        visit(node.left, result)
        result.add(node.value)
        visit(node.right, result)
    }

    fun height(): Int {
        return heightOf(root)
    }

    private fun heightOf(node: TreeNode?): Int {
        if (node == null) {
            return 0
        }
        return 1 + maxOf(heightOf(node.left), heightOf(node.right))
    }
}

fun main() {
    val tree = BinarySearchTree()
    for (x in listOf(50, 30, 70, 20, 40, 60, 80, 35)) {
        tree.insert(x)
    }
    println(tree.inorder())
    println(tree.has(35))
    println(tree.has(65))
    println(tree.height())
}

// 출력:
// [20, 30, 35, 40, 50, 60, 70, 80]
// true
// false
// 4
