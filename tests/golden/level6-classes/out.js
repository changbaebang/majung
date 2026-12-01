(function () {
  class Shape {
    constructor(name) {
      this.$name = name;
      this.$drawn = 0;
    }
    area() {
      __mj.enter("Shape.area", 5, 5);
      try {
        return 0;
      } finally {
        __mj.leave();
      }
    }
    draw() {
      __mj.enter("Shape.draw", 9, 5);
      try {
        this.$drawn = (this.$drawn + 1) | 0;
        return this.$name + " " + __mj.str(this.area(), "Double");
      } finally {
        __mj.leave();
      }
    }
    toString() {
      __mj.enter("Shape.toString", 14, 5);
      try {
        return this.$name + "(" + __mj.str(this.$drawn, "Int") + "번 그림)";
      } finally {
        __mj.leave();
      }
    }
  }
  class Square extends Shape {
    constructor(side) {
      super("정사각형");
      this.$Square$side = side;
    }
    area() {
      __mj.enter("Square.area", 20, 5);
      try {
        return this.$Square$side * this.$Square$side;
      } finally {
        __mj.leave();
      }
    }
  }
  class Circle extends Shape {
    constructor(r) {
      super("원");
      this.$Circle$radius = r;
    }
    area() {
      __mj.enter("Circle.area", 28, 5);
      try {
        return (3 * this.$Circle$radius) * this.$Circle$radius;
      } finally {
        __mj.leave();
      }
    }
    twice() {
      __mj.enter("Circle.twice", 32, 5);
      try {
        return super.toString() + "/" + this.draw();
      } finally {
        __mj.leave();
      }
    }
  }
  function main$fun() {
    __mj.enter("main", 37, 1);
    try {
      const shapes = __mj.list([new Square(2), new Circle(1)]);
      for (const s of __mj.each(shapes, 39, 5)) {
        __mj.println(s.draw());
      }
      const c = new Circle(2);
      __mj.println(c.twice());
      __mj.println(__mj.str(shapes, "List<Shape>"));
    } finally {
      __mj.leave();
    }
  }
  main$fun();
})();
__mj.end();
