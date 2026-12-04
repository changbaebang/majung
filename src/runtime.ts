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

  /**
   * Keys of a set or a map are kept in a JavaScript Map, which keeps the order they went in, as
   * Kotlin's LinkedHashMap does. A JavaScript Map takes -0.0 for 0.0; Kotlin's boxed Doubles do
   * not, so -0.0 goes in as a stand-in.
   */
  const NEG_ZERO = { negativeZero: true };
  const key = (k) => (Object.is(k, -0) ? NEG_ZERO : k);
  const unkey = (k) => (k === NEG_ZERO ? -0 : k);

  /** MutableSet, and the keys of a map seen as a set (then it shares the map's keys, and changes are counted on the map). */
  class KSet {
    constructor(m, base) {
      this.m = m;
      this.base = base ?? this;
      this.mod = 0;
    }
  }

  /** MutableMap: keys to values, and a count of changes for for-loops. */
  class KMap {
    constructor() {
      this.m = new Map();
      this.mod = 0;
      this.keyView = null;
      this.valueView = null;
    }
  }

  /** The values of a map, seen as a Collection: a view that changes with the map. */
  class KValues {
    constructor(base) {
      this.base = base;
    }
  }

  /**
   * java.util.PriorityQueue: a binary heap in an array, with Java's own siftUp and siftDown, so
   * things of the same priority come out in the order Java gives them.
   */
  class KQueue {
    constructor(comparator) {
      this.q = [];
      this.cmp = comparator;
    }
    offer(x) {
      let k = this.q.length;
      this.q.push(x);
      while (k > 0) {
        const parent = (k - 1) >>> 1;
        const e = this.q[parent];
        if (this.cmp(x, e) >= 0) break;
        this.q[k] = e;
        k = parent;
      }
      this.q[k] = x;
    }
    poll() {
      if (this.q.length === 0) return null;
      const result = this.q[0];
      const x = this.q.pop();
      const n = this.q.length;
      if (n > 0) {
        let k = 0;
        const half = n >>> 1;
        while (k < half) {
          let child = 2 * k + 1;
          let c = this.q[child];
          const right = child + 1;
          if (right < n && this.cmp(c, this.q[right]) > 0) c = this.q[(child = right)];
          if (this.cmp(x, c) <= 0) break;
          this.q[k] = c;
          k = child;
        }
        this.q[k] = x;
      }
      return result;
    }
  }

  /** What a list, set or Collection holds, in order. */
  function items(value) {
    if (value instanceof KList) return value.a;
    if (value instanceof KSet) return [...value.m.keys()].map(unkey);
    return [...value.base.m.values()];
  }

  /** "Map<String, List<Int>>" → ["String", "List<Int>"]: the types inside the outer <>. */
  function inner(type) {
    const parts = [];
    let depth = 0;
    let start = type.indexOf("<") + 1;
    for (let i = start; i < type.length - 1; i++) {
      if (type[i] === "<") depth++;
      else if (type[i] === ">") depth--;
      else if (type[i] === "," && depth === 0) {
        parts.push(type.slice(start, i).trim());
        start = i + 1;
      }
    }
    parts.push(type.slice(start, type.length - 1).trim());
    return parts;
  }
  const isElems = (type) => /^(List|MutableList|ArrayDeque|Set|MutableSet|Collection)</.test(type);
  const isMap = (type) => /^(Map|MutableMap)</.test(type);

  function str(value, type) {
    // T? and T! (a platform type): null, or the value as a T.
    if (type.endsWith("?") || type.endsWith("!")) return value === null ? "null" : str(value, type.slice(0, -1));
    if (type === "Double") return double(value);
    if (isElems(type)) {
      const [of] = inner(type);
      return "[" + items(value).map((item) => str(item, of)).join(", ") + "]";
    }
    if (isMap(type)) {
      const [k, v] = inner(type);
      return "{" + [...value.m].map(([kk, vv]) => str(unkey(kk), k) + "=" + str(vv, v)).join(", ") + "}";
    }
    return String(value);
  }

  /** equals() as a collection uses it: Doubles are boxed, so NaN equals NaN and 0.0 does not equal -0.0. */
  function same(a, b) {
    if (a instanceof KList) return b instanceof KList && a.a.length === b.a.length && a.a.every((item, i) => same(item, b.a[i]));
    // Two sets are equal when they hold the same things, in any order.
    if (a instanceof KSet) return b instanceof KSet && a.m.size === b.m.size && [...a.m.keys()].every((k) => b.m.has(k));
    if (a instanceof KMap) {
      return b instanceof KMap && a.m.size === b.m.size && [...a.m].every(([k, v]) => b.m.has(k) && same(v, b.m.get(k)));
    }
    // The values of a map are equal only to themselves, as on the JVM.
    return typeof a === "number" ? Object.is(a, b) : a === b;
  }

  /**
   * Going over a set or a map the way Kotlin's LinkedHashMap iterator does: it finds the next one
   * before the loop body runs, ends if there was none, and otherwise a change since it started is
   * ConcurrentModificationException.
   */
  function* linked(source, base, line, column, what) {
    const expected = base.mod;
    const it = source();
    let next = it.next();
    while (!next.done) {
      const current = next.value;
      next = it.next();
      yield current;
      if (next.done) return;
      if (base.mod !== expected) {
        fail(line, column, "ConcurrentModificationException", "for로 도는 동안 " + what + " 바뀌었어요. 다 돈 다음에 바꿔 보세요.");
      }
    }
  }

  /** compareTo: numbers with -0.0 before 0.0 and NaN last, Strings and Chars by UTF-16 units. */
  /** Kotlin's compareValues: null comes first, then compareTo (a Double as Double.compareTo does). */
  function compare(a, b) {
    if (a === null || b === null) return a === b ? 0 : a === null ? -1 : 1;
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

  const setChanged = (set) => {
    set.base.mod++;
  };

  // The step view (D-86). A program compiled with trace calls trace before each statement; when
  // console.record is there, the variables in sight and every object they reach are written down,
  // with each object's id kept from one step to the next.
  const frames = [{ name: "프로그램", vars: [] }];
  const fieldsOf = new Map();
  /** For each class: its <T>s, its parent type and the 마중 structure it is (DESIGN 13절). */
  const aboutOf = new Map();
  const ids = new WeakMap();
  let nextId = 1;
  let recording = true;

  const plain = (type) => (type ? type.replace(/[?!]$/, "") : "");
  /** The Kotlin type of what sits inside: "Map<String, List<Int>>", 1 → "List<Int>". */
  const typeInside = (type, at = 0) => (/<.*>$/.test(plain(type)) ? inner(plain(type))[at] : "");

  function shown(value, type) {
    const base = plain(type);
    if (typeof value === "string") return base === "Char" ? "'" + value + "'" : JSON.stringify(value);
    if (typeof value === "number") {
      if (base === "Double") return double(value);
      if (base === "Int") return String(value);
      return Number.isInteger(value) && !Object.is(value, -0) ? String(value) : double(value);
    }
    return String(value);
  }

  /** The type arguments of "Table<String, List<Int>>": ["String", "List<Int>"]. */
  function argsOf(type) {
    const open = type.indexOf("<");
    if (open < 0) return [];
    const args = [];
    let depth = 0;
    let start = open + 1;
    for (let i = start; i < type.length - 1; i++) {
      if (type[i] === "<") depth++;
      else if (type[i] === ">") depth--;
      else if (type[i] === "," && depth === 0) {
        args.push(type.slice(start, i).trim());
        start = i + 1;
      }
    }
    args.push(type.slice(start, type.length - 1).trim());
    return args;
  }

  /** A type with its <T>s replaced: "ArrayDeque<T>" with T = Int is "ArrayDeque<Int>". */
  function substituted(type, bind) {
    if (!bind || bind.size === 0) return type;
    return type.replace(/[A-Za-z_][A-Za-z0-9_]*/g, (name) => bind.get(name) ?? name);
  }

  function snapshot(line) {
    const cards = [];
    const made = new Set();
    const value = (v, type) => {
      if (v === null || v === undefined) return { text: "null" };
      if (typeof v === "function") return { text: "람다" };
      if (typeof v === "object") return { ref: card(v, type) };
      return { text: shown(v, type) };
    };
    function card(o, type) {
      let id = ids.get(o);
      if (id === undefined) {
        id = nextId++;
        ids.set(o, id);
      }
      if (made.has(id)) return id;
      made.add(id);
      const c = { id, kind: "object", type: plain(type) };
      cards.push(c);
      if (o instanceof KList) {
        c.kind = /^ArrayDeque</.test(c.type) ? "deque" : "list";
        c.items = o.a.map((x) => value(x, typeInside(type)));
      } else if (o instanceof KSet) {
        c.kind = "set";
        c.items = [...o.m.keys()].map((k) => value(unkey(k), typeInside(type)));
      } else if (o instanceof KMap) {
        c.kind = "map";
        c.entries = [...o.m].map(([k, v]) => [value(unkey(k), typeInside(type, 0)), value(v, typeInside(type, 1))]);
      } else if (o instanceof KValues) {
        c.kind = "values";
        c.items = [...o.base.m.values()].map((v) => value(v, typeInside(type)));
      } else if (o instanceof KQueue) {
        c.kind = "pq";
        c.items = o.q.map((x) => value(x, typeInside(type)));
      } else {
        // An object of a class: the fields of its parents first, then its own.
        c.type = o.constructor.name;
        const chain = [];
        for (let k = o.constructor; k && fieldsOf.has(k); k = Object.getPrototypeOf(k)) chain.unshift(k);
        // What each class's <T>s stand for: from the variable's type (Stack<Int>), then down
        // from child to parent (SumStack : Stack<Int>). Unknown ones stay T.
        const binds = new Map();
        let given = plain(type ?? "");
        if (given.split("<")[0] !== c.type) given = c.type;
        else c.type = given;
        for (const k of [...chain].reverse()) {
          const about = aboutOf.get(k) ?? { params: [] };
          const args = argsOf(given);
          const bind = new Map(about.params.map((p, i) => [p, args[i] ?? p]));
          binds.set(k, bind);
          if (about.structure) c.structure = about.structure;
          if (about.parent) given = substituted(about.parent, bind);
        }
        c.fields = [];
        for (const k of chain) {
          for (const [js, name, fieldType] of fieldsOf.get(k)) {
            // A field that holds the same class (next, left, right) links nodes into a list or a tree.
            const link = plain(fieldType).split("<")[0] === o.constructor.name;
            c.fields.push({ name, value: value(o[js], substituted(fieldType, binds.get(k))), link });
          }
        }
      }
      return id;
    }
    const seen = frames.map((frame) => ({
      name: frame.name,
      vars: frame.vars.map(([name, v, type]) => ({ name, type, value: value(v, type) })),
    }));
    return { line, frames: seen, cards };
  }

  const api = {
    /** The fields of a class, for the step view: [js name, Kotlin name, type]. */
    fields(constructor, list, about) {
      fieldsOf.set(constructor, list);
      aboutOf.set(constructor, about);
    },
    /** One step: the line about to run (null at the end), the variables in sight, and the 마중 structure's file it is in. */
    trace(line, vars, file) {
      if (!recording || typeof console.record !== "function") return;
      frames[frames.length - 1].vars = vars;
      const step = snapshot(line);
      if (file !== undefined) step.file = file;
      recording = console.record(step) !== false;
    },
    /** A value as Kotlin's toString writes it; the checker knows its type. */
    str,
    eq: same,
    /** x in c: contains of a list, set or Collection, containsKey of a map. */
    isIn(where, value) {
      if (where instanceof KList) return where.a.some((item) => same(item, value));
      if (where instanceof KSet || where instanceof KMap) return where.m.has(key(value));
      return [...where.base.m.values()].some((item) => same(item, value));
    },
    /** size of a set, a map, or a Collection. */
    size(value) {
      if (value instanceof KList) return value.a.length;
      if (value instanceof KQueue) return value.q.length;
      if (value instanceof KValues) return value.base.m.size;
      return value.m.size;
    },
    /** for over a set or a Collection. */
    eachOf(value, line, column) {
      if (value instanceof KList) return this.each(value, line, column);
      if (value instanceof KSet) return linked(() => value.m.keys(), value.base, line, column, value.base === value ? "집합이" : "맵이");
      return linked(() => value.base.m.values(), value.base, line, column, "맵이");
    },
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
    sets: {
      make(values) {
        const set = new KSet(new Map());
        for (const value of values) set.m.set(key(value), true);
        return set;
      },
      isEmpty: (set) => set.m.size === 0,
      isNotEmpty: (set) => set.m.size !== 0,
      contains: (set, value) => set.m.has(key(value)),
      add(set, value) {
        if (set.m.has(key(value))) return false;
        set.m.set(key(value), true);
        setChanged(set);
        return true;
      },
      remove(set, value) {
        if (!set.m.delete(key(value))) return false;
        setChanged(set);
        return true;
      },
      clear(set) {
        set.m.clear();
        setChanged(set);
      },
    },
    maps: {
      make: () => new KMap(),
      /** m[k] = v: a key already there keeps its place, and changing its value is not a change to the map's shape. */
      put(map, k, v) {
        if (!map.m.has(key(k))) map.mod++;
        map.m.set(key(k), v);
      },
      isEmpty: (map) => map.m.size === 0,
      isNotEmpty: (map) => map.m.size !== 0,
      containsKey: (map, k) => map.m.has(key(k)),
      getOrDefault: (map, k, otherwise) => (map.m.has(key(k)) ? map.m.get(key(k)) : otherwise),
      keys: (map) => (map.keyView ??= new KSet(map.m, map)),
      values: (map) => (map.valueView ??= new KValues(map)),
      /** m[k] and m.get(k): the value, or null when the key is not there. */
      get: (map, k) => (map.m.has(key(k)) ? map.m.get(key(k)) : null),
      /** The value it took out, or null (before level 9 the value is not used, D-69). */
      remove(map, k) {
        if (!map.m.has(key(k))) return null;
        const value = map.m.get(key(k));
        map.m.delete(key(k));
        map.mod++;
        return value;
      },
      clear(map) {
        map.m.clear();
        map.mod++;
      },
    },
    /** A Collection: a list, a set, or a map's values. */
    /** A platform value (E!) used as a non-null one: null is Kotlin's NullPointerException. */
    nn(value, line, column, from = "PriorityQueue") {
      const what = from === "Heap" ? "Heap이" : "PriorityQueue가";
      if (value === null) fail(line, column, "NullPointerException", "값이 null이에요. " + what + " 비어 있지 않은지 먼저 확인해 보세요.");
      return value;
    },
    std: {
      repeat(times, action) {
        for (let i = 0; i < times; i++) action(i);
      },
      /** compareBy { selector }: compares what the selector gives, with compareValues. */
      compareBy: (selector) => (a, b) => compare(selector(a), selector(b)),
      priorityQueue: (comparator) => new KQueue(typeof comparator === "function" ? comparator : compare),
      /** MutableList(size) { index -> value }: only 마중 Grid writes it (D-118). */
      mutableList(size, init) {
        const items = [];
        for (let i = 0; i < size; i++) items.push(init(i));
        return new KList(items);
      },
    },
    pq: {
      add(queue, value, line, column) {
        if (value === null) fail(line, column, "NullPointerException", "PriorityQueue에는 null을 넣을 수 없어요.");
        queue.offer(value);
        return true;
      },
      poll: (queue) => queue.poll(),
      peek: (queue) => (queue.q.length === 0 ? null : queue.q[0]),
      isEmpty: (queue) => queue.q.length === 0,
      isNotEmpty: (queue) => queue.q.length !== 0,
    },
    coll: {
      filter(value, keep, line, column) {
        const out = [];
        for (const item of api.eachOf(value, line, column)) if (keep(item)) out.push(item);
        return new KList(out);
      },
      map(value, change, line, column) {
        const out = [];
        for (const item of api.eachOf(value, line, column)) out.push(change(item));
        return new KList(out);
      },
      forEach(value, action, line, column) {
        for (const item of api.eachOf(value, line, column)) action(item);
      },
      any(value, test, line, column) {
        for (const item of api.eachOf(value, line, column)) if (test(item)) return true;
        return false;
      },
      all(value, test, line, column) {
        for (const item of api.eachOf(value, line, column)) if (!test(item)) return false;
        return true;
      },
      count(value, test, line, column) {
        let n = 0;
        for (const item of api.eachOf(value, line, column)) if (test(item)) n = (n + 1) | 0;
        return n;
      },
      /** sumOf with Ints wraps around as Kotlin's Int does. */
      sumOfInt(value, of, line, column) {
        let sum = 0;
        for (const item of api.eachOf(value, line, column)) sum = (sum + of(item)) | 0;
        return sum;
      },
      sumOfDouble(value, of, line, column) {
        let sum = 0;
        for (const item of api.eachOf(value, line, column)) sum += of(item);
        return sum;
      },
      /** A stable sort, as Kotlin's sortedBy (TimSort on a copy). */
      sortedBy: (value, by) => new KList([...items(value)].sort((a, b) => compare(by(a), by(b)))),
      sortedByDescending: (value, by) => new KList([...items(value)].sort((a, b) => compare(by(b), by(a)))),
      take(value, n, line, column) {
        if (n < 0) fail(line, column, "IllegalArgumentException", "take에는 0 이상의 수를 넣어요. 지금은 " + n + "이에요.");
        return new KList(items(value).slice(0, n));
      },
      isEmpty: (value) => items(value).length === 0,
      isNotEmpty: (value) => items(value).length !== 0,
      contains: (value, x) => items(value).some((item) => same(item, x)),
    },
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
      frames.push({ name, vars: [] });
    },
    leave() {
      depth--;
      frames.pop();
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
  return api;
})();
`;
