(function () {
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
      const count = __mj.maps.make();
      for (let $i1 = 0, $s1 = "banana"; $i1 < $s1.length; $i1++) {
        const c = $s1[$i1];
        __mj.maps.put(count, c, (__mj.maps.getOrDefault(count, c, 0, 38, 20) + 1) | 0);
      }
      __mj.println(__mj.str(count, "MutableMap<Char, Int>"));
      const seen = __mj.sets.make([1, 2]);
      __mj.println(__mj.str(__mj.isIn(seen, 3) || __mj.isIn(count, "n"), "Boolean"));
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
