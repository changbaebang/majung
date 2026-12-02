(function () {
  class Node {
    constructor(value, next) {
      this.$value = value;
      this.$next = next;
    }
  }
  function sum$fun(head) {
    __mj.enter("sum", 6, 1);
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
    __mj.enter("main", 16, 1);
    try {
      const list = new Node(1, new Node(2, null));
      __mj.println(__mj.str(sum$fun(list), "Int"));
      __mj.println(__mj.str((($t2) => ($t2 === null) ? (-1) : $t2)((($t1) => ($t1 === null) ? null : $t1.$value)((list === null) ? null : list.$next)), "Int"));
      const words = __mj.list(["bb", "a", "ccc"]);
      __mj.println(__mj.str(__mj.coll.map(__mj.coll.filter(words, (it) => { return it.length > 1; }, 21, 13), (w) => { return w.length; }, 21, 13), "List<Int>"));
      __mj.println(__mj.str(__mj.coll.sortedBy(words, (it) => { return it.length; }, 22, 13), "List<String>"));
      const q = __mj.std.priorityQueue(__mj.std.compareBy((it) => { return it.length; }, 23, 35), 23, 13);
      __mj.coll.forEach(words, (it) => { __mj.pq.add(q, it, 24, 21); }, 24, 5);
      while (__mj.pq.isNotEmpty(q, 25, 12)) {
        __mj.println(__mj.str(__mj.nn(__mj.pq.poll(q, 26, 17), 26, 17).length, "Int"));
      }
    } finally {
      __mj.leave();
    }
  }
  main$fun();
})();
__mj.end();
