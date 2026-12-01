(function () {
  function isBalanced$fun(text) {
    __mj.enter("isBalanced", 2, 1);
    try {
      const stack = __mj.list([]);
      for (let $i1 = 0, $s1 = text; $i1 < $s1.length; $i1++) {
        const c = $s1[$i1];
        if (c === "(") {
          __mj.list.addLast(stack, c, 6, 13);
        } else if (c === ")") {
          if (__mj.list.isEmpty(stack, 8, 17)) {
            return false;
          }
          __mj.list.removeLast(stack, 9, 13);
        }
      }
      return __mj.list.isEmpty(stack, 12, 12);
    } finally {
      __mj.leave();
    }
  }
  const queue = __mj.list([]);
  __mj.list.addLast(queue, "민지", 16, 1);
  __mj.list.addLast(queue, "서준", 17, 1);
  __mj.println(__mj.list.removeFirst(queue, 18, 12) + " 차례, 남은 사람 " + __mj.str(queue.a.length, "Int") + "명");
  const scores = __mj.list([70, 85]);
  __mj.set(scores, 0, (__mj.get(scores, 0, 21, 1) + 5) | 0, 21, 1);
  for (let $i2 = 0, $end2 = scores.a.length; $i2 < $end2; $i2++) {
    const i = $i2;
    __mj.println(__mj.str(i, "Int") + ": " + __mj.str(__mj.get(scores, i, 23, 20), "Int"));
  }
  const words = __mj.text.split("c a b", " ", 25, 27);
  __mj.println(__mj.str(__mj.eq(__mj.list.sorted(words, 26, 9), __mj.list(["a", "b", "c"])), "Boolean"));
  const grid = __mj.list([__mj.list([1]), __mj.list([])]);
  __mj.println(__mj.str(grid, "List<List<Int>>"));
  __mj.println(__mj.str(isBalanced$fun("(a(b))") && (!isBalanced$fun(")(")), "Boolean"));
  __mj.println(__mj.str(Math.max(__mj.text.toInt("12", 30, 15), __mj.list.last(scores, 30, 29)), "Int"));
})();
__mj.end();
