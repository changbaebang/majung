(function () {
  function gcd$fun(a, b) {
    __mj.enter("gcd", 2, 1);
    try {
      if (b === 0) {
        return a;
      }
      return gcd$fun(b, __mj.irem(a, b, 4, 19));
    } finally {
      __mj.leave();
    }
  }
  function grade$fun(score) {
    __mj.enter("grade", 7, 1);
    try {
      return (score >= 90) ? "A" : ((score >= 80) ? "B" : "C");
    } finally {
      __mj.leave();
    }
  }
  function report$fun(name, score) {
    __mj.enter("report", 15, 1);
    try {
      if (score < 0) {
        __mj.println(name + ": 점수가 없어요");
        return;
      }
      __mj.println(name + ": " + grade$fun(score));
    } finally {
      __mj.leave();
    }
  }
  __mj.println(__mj.str(gcd$fun(48, 18), "Int"));
  report$fun("민지", 85);
  report$fun("서준", -1);
  {
    const $when1 = __mj.irem(gcd$fun(12, 8), 3, 26, 7);
    if ($when1 === 0) {
      __mj.println("나누어떨어져요");
    } else if (($when1 === 1) || ($when1 === 2)) {
      const left = __mj.irem(gcd$fun(12, 8), 3, 29, 25);
      __mj.println("나머지 " + __mj.str(left, "Int"));
    }
  }
})();
__mj.end();
