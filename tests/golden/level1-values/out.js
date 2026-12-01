(function () {
  const name = "마중";
  let total = 10;
  total = (total + 5) | 0;
  total = (Math.imul(total, 2) - (-3)) | 0;
  const rate = __mj.idiv(total, 4, 8, 20) + 0.5;
  const c = "\n";
  __mj.println(name + ": " + __mj.str(total, "Int") + "점, 비율 " + __mj.str(rate, "Double") + "\t\"끝\" $");
  __mj.print(__mj.str("k", "Char"));
  __mj.println("");
})();
__mj.end();
