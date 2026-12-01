// The runtime every compiled program carries, as JavaScript source. It makes JavaScript behave
// the way Kotlin does where the two differ: Int arithmetic, how numbers print, and run time errors.
// It writes through `console.log`, which the caller can stand in for.

export const RUNTIME = String.raw`const __mj = (() => {
  let pending = "";
  /** Calls in progress; a recursion deeper than this is taken as one that never stops. */
  let depth = 0;
  const DEPTH_LIMIT = 3000;
  const out = (line) => console.log(line);

  function fail(line, column, exception, detail) {
    throw new Error(line + ":" + column + " run " + exception + ": " + detail);
  }

  /** Double.toString on the JVM: a decimal point always, E notation outside [0.001, 10^7). */
  function double(value) {
    if (Number.isNaN(value)) return "NaN";
    if (value === Infinity) return "Infinity";
    if (value === -Infinity) return "-Infinity";
    if (value === 0) return Object.is(value, -0) ? "-0.0" : "0.0";
    const size = Math.abs(value);
    if (size >= 1e-3 && size < 1e7) {
      const text = String(value);
      return text.includes(".") ? text : text + ".0";
    }
    let [mantissa, exponent] = value.toExponential().split("e");
    if (!mantissa.includes(".")) mantissa += ".0";
    return mantissa + "E" + (exponent.startsWith("+") ? exponent.slice(1) : exponent);
  }

  return {
    /** A value as Kotlin's toString writes it; the checker knows its type. */
    str(value, type) {
      return type === "Double" ? double(value) : String(value);
    },
    println(text) {
      out(pending + text);
      pending = "";
    },
    print(text) {
      pending += text;
    },
    /** Whatever print left without a newline. */
    end() {
      if (pending !== "") out(pending);
      pending = "";
    },
    idiv(a, b, line, column) {
      if (b === 0) fail(line, column, "ArithmeticException", "0으로 나눌 수 없어요.");
      return (a / b) | 0;
    },
    enter(name, line, column) {
      if (++depth > DEPTH_LIMIT) {
        depth = 0;
        fail(line, column, "StackOverflowError", name + "이(가) 자기 자신을 너무 많이 불렀어요. 멈추는 조건이 있는지 확인해 보세요.");
      }
    },
    leave() {
      depth--;
    },
    /** A range's step must be positive, as Kotlin requires. */
    step(value, line, column) {
      if (value <= 0) fail(line, column, "IllegalArgumentException", "step은 0보다 커야 해요. 지금은 " + value + "이에요.");
      return value;
    },
    irem(a, b, line, column) {
      if (b === 0) fail(line, column, "ArithmeticException", "0으로 나눈 나머지는 구할 수 없어요.");
      return (a % b) | 0;
    },
  };
})();
`;
