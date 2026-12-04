(function () {
  class Stack {
    constructor() {
      this.$items = __mj.list([]);
    }
    push(x) {
      __mj.enter("Stack.push", "마중/Stack.kt 6", 5);
      try {
        __mj.list.addLast(this.$items, x, "마중/Stack.kt 6", 27);
      } finally {
        __mj.leave();
      }
    }
    pop() {
      __mj.enter("Stack.pop", "마중/Stack.kt 7", 5);
      try {
        return __mj.list.removeLast(this.$items, "마중/Stack.kt 7", 32);
      } finally {
        __mj.leave();
      }
    }
    top() {
      __mj.enter("Stack.top", "마중/Stack.kt 8", 5);
      try {
        return __mj.list.last(this.$items, "마중/Stack.kt 8", 32);
      } finally {
        __mj.leave();
      }
    }
    size() {
      __mj.enter("Stack.size", "마중/Stack.kt 9", 5);
      try {
        return this.$items.a.length;
      } finally {
        __mj.leave();
      }
    }
    isEmpty() {
      __mj.enter("Stack.isEmpty", "마중/Stack.kt 10", 5);
      try {
        return __mj.list.isEmpty(this.$items, "마중/Stack.kt 10", 42);
      } finally {
        __mj.leave();
      }
    }
    toString() {
      __mj.enter("Stack.toString", "마중/Stack.kt 11", 5);
      try {
        return __mj.str(this.$items, "ArrayDeque<T>");
      } finally {
        __mj.leave();
      }
    }
  }
  class Queue {
    constructor() {
      this.$items = __mj.list([]);
    }
    enqueue(x) {
      __mj.enter("Queue.enqueue", "마중/Queue.kt 6", 5);
      try {
        __mj.list.addLast(this.$items, x, "마중/Queue.kt 6", 30);
      } finally {
        __mj.leave();
      }
    }
    dequeue() {
      __mj.enter("Queue.dequeue", "마중/Queue.kt 7", 5);
      try {
        return __mj.list.removeFirst(this.$items, "마중/Queue.kt 7", 36);
      } finally {
        __mj.leave();
      }
    }
    front() {
      __mj.enter("Queue.front", "마중/Queue.kt 8", 5);
      try {
        return __mj.list.first(this.$items, "마중/Queue.kt 8", 34);
      } finally {
        __mj.leave();
      }
    }
    size() {
      __mj.enter("Queue.size", "마중/Queue.kt 9", 5);
      try {
        return this.$items.a.length;
      } finally {
        __mj.leave();
      }
    }
    isEmpty() {
      __mj.enter("Queue.isEmpty", "마중/Queue.kt 10", 5);
      try {
        return __mj.list.isEmpty(this.$items, "마중/Queue.kt 10", 42);
      } finally {
        __mj.leave();
      }
    }
    toString() {
      __mj.enter("Queue.toString", "마중/Queue.kt 11", 5);
      try {
        return __mj.str(this.$items, "ArrayDeque<T>");
      } finally {
        __mj.leave();
      }
    }
  }
  function isBalanced$fun(text) {
    __mj.enter("isBalanced", 2, 1);
    try {
      const stack = new Stack();
      for (let $i1 = 0, $s1 = text; $i1 < $s1.length; $i1++) {
        const c = $s1[$i1];
        if (c === "(") {
          stack.push(c);
        } else if (c === ")") {
          if (stack.isEmpty()) {
            return false;
          }
          stack.pop();
        }
      }
      return stack.isEmpty();
    } finally {
      __mj.leave();
    }
  }
  const queue = new Queue();
  queue.enqueue("민지");
  queue.enqueue("서준");
  __mj.println(queue.dequeue() + " 차례, 남은 사람 " + __mj.str(queue.size(), "Int") + "명");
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
