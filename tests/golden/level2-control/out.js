(function () {
  const score = 72;
  if (score >= 90) {
    __mj.println("A");
  } else if ((score >= 70) && (score < 80)) {
    __mj.println("C");
  } else {
    __mj.println("F");
  }
  let total = 0;
  let n = 0;
  while (n < 20) {
    n = (n + 1) | 0;
    if (__mj.irem(n, 3, 17, 9) === 0) {
      continue;
    }
    if ((n > 10) || (!(total < 100))) {
      break;
    }
    total = (total + n) | 0;
  }
  __mj.println(__mj.str(n, "Int") + " " + __mj.str(total, "Int"));
  for (let $i1 = 1, $end1 = 3; $i1 <= $end1; $i1++) {
    const i = $i1;
    __mj.print(__mj.str(i, "Int"));
  }
  __mj.println("");
  for (let $i2 = 6, $end2 = 0, $step2 = __mj.step(2, 25, 27); $i2 >= $end2; $i2 -= $step2) {
    const i = $i2;
    const half = __mj.idiv(i, 2, 26, 21);
    __mj.print(__mj.str(half, "Int") + " ");
  }
  __mj.println("");
  const big = (() => { if (total > 30) { return "크다"; } else { __mj.println("작은 쪽"); return "작다"; } })();
  __mj.println(big);
})();
__mj.end();
