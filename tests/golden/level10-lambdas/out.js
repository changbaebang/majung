(function () {
  class Heap {
    constructor(order) {
      this.$items = __mj.std.priorityQueue(order, "마중/Heap.kt 6", 27);
    }
    push(x) {
      __mj.enter("Heap.push", "마중/Heap.kt 8", 5);
      try {
        __mj.pq.add(this.$items, x, "마중/Heap.kt 8", 27);
      } finally {
        __mj.leave();
      }
    }
    pop() {
      __mj.enter("Heap.pop", "마중/Heap.kt 9", 5);
      try {
        return __mj.pq.poll(this.$items, "마중/Heap.kt 9", 32);
      } finally {
        __mj.leave();
      }
    }
    top() {
      __mj.enter("Heap.top", "마중/Heap.kt 10", 5);
      try {
        return __mj.pq.peek(this.$items, "마중/Heap.kt 10", 32);
      } finally {
        __mj.leave();
      }
    }
    size() {
      __mj.enter("Heap.size", "마중/Heap.kt 11", 5);
      try {
        return __mj.size(this.$items);
      } finally {
        __mj.leave();
      }
    }
    isEmpty() {
      __mj.enter("Heap.isEmpty", "마중/Heap.kt 12", 5);
      try {
        return __mj.pq.isEmpty(this.$items, "마중/Heap.kt 12", 42);
      } finally {
        __mj.leave();
      }
    }
  }
  class Node {
    constructor(value, next) {
      this.$value = value;
      this.$next = next;
    }
  }
  function sum$fun(head) {
    __mj.enter("sum", 4, 1);
    try {
      let cur = head;
      let total = 0;
      while (cur !== null) {
        total = (total + cur.$value) | 0;
        cur = cur.$next;
      }
      return total;
    } finally {
      __mj.leave();
    }
  }
  function main$fun() {
    __mj.enter("main", 14, 1);
    try {
      const list = new Node(1, new Node(2, null));
      __mj.println(__mj.str(sum$fun(list), "Int"));
      __mj.println(__mj.str((($t2) => ($t2 === null) ? (-1) : $t2)((($t1) => ($t1 === null) ? null : $t1.$value)((list === null) ? null : list.$next)), "Int"));
      const words = __mj.list(["bb", "a", "ccc"]);
      __mj.println(__mj.str(__mj.coll.map(__mj.coll.filter(words, (it) => { return it.length > 1; }, 19, 13), (w) => { return w.length; }, 19, 13), "List<Int>"));
      __mj.println(__mj.str(__mj.coll.sortedBy(words, (it) => { return it.length; }, 20, 13), "List<String>"));
      const q = new Heap(__mj.std.compareBy((it) => { return it.length; }, 21, 26));
      __mj.coll.forEach(words, (it) => { q.push(it); }, 22, 5);
      while (!q.isEmpty()) {
        __mj.println(__mj.str(__mj.nn(q.pop(), 24, 17, "Heap").length, "Int"));
      }
    } finally {
      __mj.leave();
    }
  }
  main$fun();
})();
__mj.end();
