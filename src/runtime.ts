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

  /** List, MutableList and ArrayDeque are all this: the items, and a count of changes for for-loops. */
  class KList {
    constructor(a) {
      this.a = a;
      this.mod = 0;
    }
  }

  /** The type inside <>: "List<List<Int>>" → "List<Int>". */
  const inner = (type) => type.slice(type.indexOf("<") + 1, -1);
  const isList = (type) => /^(List|MutableList|ArrayDeque)</.test(type);

  function str(value, type) {
    if (type === "Double") return double(value);
    if (isList(type)) {
      const of = inner(type);
      return "[" + value.a.map((item) => str(item, of)).join(", ") + "]";
    }
    return String(value);
  }

  /** equals() as a collection uses it: Doubles are boxed, so NaN equals NaN and 0.0 does not equal -0.0. */
  function same(a, b) {
    if (a instanceof KList) return b instanceof KList && a.a.length === b.a.length && a.a.every((item, i) => same(item, b.a[i]));
    return typeof a === "number" ? Object.is(a, b) : a === b;
  }

  /** compareTo: numbers with -0.0 before 0.0 and NaN last, Strings and Chars by UTF-16 units. */
  function compare(a, b) {
    if (a < b) return -1;
    if (a > b) return 1;
    if (typeof a !== "number") return 0;
    if (a === b) return Object.is(a, b) ? 0 : Object.is(a, -0) ? -1 : 1;
    return Number.isNaN(a) === Number.isNaN(b) ? 0 : Number.isNaN(a) ? 1 : -1;
  }

  function checkIndex(size, index, line, column, what, exception) {
    if (index >= 0 && index < size) return;
    const detail = size === 0
      ? what + "이 비어 있는데 " + index + "번 칸을 찾았어요."
      : what + "의 칸 번호는 0부터 " + (size - 1) + "까지인데 " + index + "번 칸을 찾았어요.";
    fail(line, column, exception, detail);
  }

  function notEmpty(list, line, column, taking) {
    if (list.a.length === 0) fail(line, column, "NoSuchElementException", taking ? "비어 있어서 꺼낼 것이 없어요." : "비어 있어서 볼 것이 없어요.");
  }

  const changed = (list) => {
    list.mod++;
  };

  return {
    /** A value as Kotlin's toString writes it; the checker knows its type. */
    str,
    eq: same,
    get(list, index, line, column) {
      checkIndex(list.a.length, index, line, column, "목록", "IndexOutOfBoundsException");
      return list.a[index];
    },
    set(list, index, value, line, column) {
      checkIndex(list.a.length, index, line, column, "목록", "IndexOutOfBoundsException");
      list.a[index] = value;
    },
    charAt(text, index, line, column) {
      checkIndex(text.length, index, line, column, "문자열", "StringIndexOutOfBoundsException");
      return text[index];
    },
    /**
     * for (x in list), the way Kotlin's ArrayList iterator goes: it stops when its place reaches the size,
     * and a change since it started is ConcurrentModificationException.
     */
    *each(list, line, column) {
      const expected = list.mod;
      let cursor = 0;
      while (cursor !== list.a.length) {
        if (list.mod !== expected) {
          fail(line, column, "ConcurrentModificationException", "for로 도는 동안 목록이 바뀌었어요. 다 돈 다음에 바꾸거나, 칸 번호(indices)로 돌아 보세요.");
        }
        yield list.a[cursor++];
      }
    },
    /** listOf and the others make a list; the members of List, MutableList and ArrayDeque hang on it. */
    list: Object.assign((items) => new KList(items), {
      isEmpty: (list) => list.a.length === 0,
      isNotEmpty: (list) => list.a.length !== 0,
      contains: (list, value) => list.a.some((item) => same(item, value)),
      first(list, line, column) {
        notEmpty(list, line, column, false);
        return list.a[0];
      },
      last(list, line, column) {
        notEmpty(list, line, column, false);
        return list.a[list.a.length - 1];
      },
      sorted: (list) => new KList([...list.a].sort(compare)),
      sortedDescending: (list) => new KList([...list.a].sort((a, b) => compare(b, a))),
      add(list, value) {
        list.a.push(value);
        changed(list);
        return true;
      },
      removeAt(list, index, line, column) {
        checkIndex(list.a.length, index, line, column, "목록", "IndexOutOfBoundsException");
        changed(list);
        return list.a.splice(index, 1)[0];
      },
      clear(list) {
        list.a.length = 0;
        changed(list);
      },
      addLast(list, value) {
        list.a.push(value);
        changed(list);
      },
      addFirst(list, value) {
        list.a.unshift(value);
        changed(list);
      },
      removeLast(list, line, column) {
        notEmpty(list, line, column, true);
        changed(list);
        return list.a.pop();
      },
      removeFirst(list, line, column) {
        notEmpty(list, line, column, true);
        changed(list);
        return list.a.shift();
      },
    }),
    text: {
      split: (text, delimiter) => new KList(delimiter === "" ? ["", ...text.split(""), ""] : text.split(delimiter)),
      toInt(text, line, column) {
        const value = /^[+-]?[0-9]+$/.test(text) ? Number(text) : NaN;
        if (!(value >= -2147483648 && value <= 2147483647)) fail(line, column, "NumberFormatException", '"' + text + '"은(는) Int로 바꿀 수 없어요.');
        return value;
      },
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
