(function () {
  class Table {
    constructor() {
      this.$items = __mj.maps.make();
    }
    put(key, value) {
      __mj.enter("Table.put", "마중/Table.kt 6", 5);
      try {
        __mj.maps.put(this.$items, key, value);
      } finally {
        __mj.leave();
      }
    }
    getOr(key, otherwise) {
      __mj.enter("Table.getOr", "마중/Table.kt 7", 5);
      try {
        return __mj.maps.getOrDefault(this.$items, key, otherwise, "마중/Table.kt 7", 54);
      } finally {
        __mj.leave();
      }
    }
    has(key) {
      __mj.enter("Table.has", "마중/Table.kt 8", 5);
      try {
        return __mj.maps.containsKey(this.$items, key, "마중/Table.kt 8", 44);
      } finally {
        __mj.leave();
      }
    }
    remove(key) {
      __mj.enter("Table.remove", "마중/Table.kt 9", 5);
      try {
        __mj.maps.remove(this.$items, key, "마중/Table.kt 9", 31);
      } finally {
        __mj.leave();
      }
    }
    keys() {
      __mj.enter("Table.keys", "마중/Table.kt 10", 5);
      try {
        const result = __mj.list([]);
        for (const key of __mj.eachOf(__mj.maps.keys(this.$items, "마중/Table.kt 12", 21), "마중/Table.kt 12", 9)) {
          __mj.list.add(result, key, "마중/Table.kt 12", 33);
        }
        return result;
      } finally {
        __mj.leave();
      }
    }
    size() {
      __mj.enter("Table.size", "마중/Table.kt 15", 5);
      try {
        return __mj.size(this.$items);
      } finally {
        __mj.leave();
      }
    }
    isEmpty() {
      __mj.enter("Table.isEmpty", "마중/Table.kt 16", 5);
      try {
        return __mj.maps.isEmpty(this.$items, "마중/Table.kt 16", 42);
      } finally {
        __mj.leave();
      }
    }
    toString() {
      __mj.enter("Table.toString", "마중/Table.kt 17", 5);
      try {
        return __mj.str(this.$items, "MutableMap<K, V>");
      } finally {
        __mj.leave();
      }
    }
  }
  class Counter {
    constructor() {
      this.$items = __mj.maps.make();
    }
    add(key) {
      __mj.enter("Counter.add", "마중/Counter.kt 6", 5);
      try {
        __mj.maps.put(this.$items, key, (__mj.maps.getOrDefault(this.$items, key, 0, "마중/Counter.kt 6", 41) + 1) | 0);
      } finally {
        __mj.leave();
      }
    }
    count(key) {
      __mj.enter("Counter.count", "마중/Counter.kt 7", 5);
      try {
        return __mj.maps.getOrDefault(this.$items, key, 0, "마중/Counter.kt 7", 42);
      } finally {
        __mj.leave();
      }
    }
    keys() {
      __mj.enter("Counter.keys", "마중/Counter.kt 8", 5);
      try {
        const result = __mj.list([]);
        for (const key of __mj.eachOf(__mj.maps.keys(this.$items, "마중/Counter.kt 10", 21), "마중/Counter.kt 10", 9)) {
          __mj.list.add(result, key, "마중/Counter.kt 10", 33);
        }
        return result;
      } finally {
        __mj.leave();
      }
    }
    size() {
      __mj.enter("Counter.size", "마중/Counter.kt 13", 5);
      try {
        return __mj.size(this.$items);
      } finally {
        __mj.leave();
      }
    }
    isEmpty() {
      __mj.enter("Counter.isEmpty", "마중/Counter.kt 14", 5);
      try {
        return __mj.maps.isEmpty(this.$items, "마중/Counter.kt 14", 42);
      } finally {
        __mj.leave();
      }
    }
    toString() {
      __mj.enter("Counter.toString", "마중/Counter.kt 15", 5);
      try {
        return __mj.str(this.$items, "MutableMap<K, Int>");
      } finally {
        __mj.leave();
      }
    }
  }
  class Animal {
    constructor(legs) {
      this.$legs = legs;
    }
  }
  class Cat extends Animal {
    constructor() {
      super(4);
    }
    name() {
      __mj.enter("Cat.name", 11, 5);
      try {
        return "고양이";
      } finally {
        __mj.leave();
      }
    }
    sound() {
      __mj.enter("Cat.sound", 15, 5);
      try {
        return "야옹";
      } finally {
        __mj.leave();
      }
    }
  }
  class Box {
    constructor(item) {
      this.$Box$item = item;
    }
    get() {
      __mj.enter("Box.get", 21, 5);
      try {
        return this.$Box$item;
      } finally {
        __mj.leave();
      }
    }
  }
  function firstOf$fun(xs) {
    __mj.enter("firstOf", 26, 1);
    try {
      return __mj.get(xs, 0, 27, 12);
    } finally {
      __mj.leave();
    }
  }
  function main$fun() {
    __mj.enter("main", 30, 1);
    try {
      const a = new Cat();
      __mj.println(a.name() + " " + a.sound() + " " + __mj.str(a.$legs, "Int"));
      const b = new Box(2);
      __mj.println(__mj.str(b.get(), "Double"));
      __mj.println(firstOf$fun(__mj.list(["가", "나"])));
      const count = new Counter();
      for (let $i1 = 0, $s1 = "banana"; $i1 < $s1.length; $i1++) {
        const c = $s1[$i1];
        count.add(c);
      }
      __mj.println(__mj.str(count, "Counter<Char>"));
      const seen = new Table();
      seen.put(1, true);
      __mj.println(__mj.str(seen.has(3) || (count.count("n") > 0), "Boolean"));
      {
        const $when1 = a.$legs;
        if ((0 <= $when1) && ($when1 <= 2)) {
          __mj.println("두 발");
        } else if (!((0 <= $when1) && ($when1 <= 4))) {
          __mj.println("많은 발");
        } else {
          __mj.println("네 발");
        }
      }
    } finally {
      __mj.leave();
    }
  }
  main$fun();
})();
__mj.end();
