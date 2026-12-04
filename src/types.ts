// Types the checker works with, written the way Kotlin writes them.

export type Primitive = { kind: "Int" } | { kind: "Double" } | { kind: "Boolean" } | { kind: "Char" } | { kind: "String" } | { kind: "Unit" };

/** List is read-only; MutableList can change; ArrayDeque is a MutableList with both ends open. */
export type CollectionKind = "List" | "MutableList" | "ArrayDeque";
export type SetKind = "Set" | "MutableSet";
export type MapKind = "Map" | "MutableMap";
/** What `map.values` gives: something to go over and look into, but not a List. */
export type ElemKind = CollectionKind | SetKind | "Collection";

/**
 * What the type system needs to know about a class or interface the program declares: its type
 * parameters, and its parent class and interfaces with the type arguments it gives them.
 */
export type ClassShape = {
  name: string;
  isInterface: boolean;
  typeParams: string[];
  parent: ClassShape | null;
  parentArgs: Type[];
  interfaces: { shape: ClassShape; args: Type[] }[];
};

export type ClassType = { kind: "Class"; name: string; shape: ClassShape; args: Type[] };

export type Type =
  | Primitive
  | { kind: ElemKind; elem: Type }
  | { kind: MapKind; key: Type; value: Type }
  | { kind: "IntRange" }
  | ClassType
  /** A type parameter such as `T` inside the class or function that declares it. */
  | { kind: "TypeParam"; name: string }
  /**
   * `T?`. With `platform`, Kotlin's `T!`: what a Java method such as PriorityQueue.poll gives. It may
   * be null, yet it can be used as a T; using a null one that way is a NullPointerException.
   * With `generic` as well, it is 마중 Heap's pop or top: Kotlin's type is T, so a null Int, Double,
   * Char or Boolean fails as soon as it is used as one, and other nulls pass on unchecked (D-120).
   */
  | { kind: "Nullable"; of: Type; platform?: boolean; generic?: boolean }
  /** The type of `null` itself (Kotlin's `Nothing?`). */
  | { kind: "Null" }
  /** java.util.PriorityQueue<E> (D-10): not a Collection in 마중, only add, poll, peek and size. */
  | { kind: "PriorityQueue"; elem: Type }
  /** What compareBy makes: Comparator<T>. */
  | { kind: "Comparator"; elem: Type };

export const INT: Type = { kind: "Int" };
export const DOUBLE: Type = { kind: "Double" };
export const BOOLEAN: Type = { kind: "Boolean" };
export const CHAR: Type = { kind: "Char" };
export const STRING: Type = { kind: "String" };
export const UNIT: Type = { kind: "Unit" };
export const INT_RANGE: Type = { kind: "IntRange" };
export const NULL: Type = { kind: "Null" };

/** `T?`: null may stand where a T does. Already nullable types stay as they are. */
export function nullable(type: Type): Type {
  return type.kind === "Nullable" || type.kind === "Null" ? type : { kind: "Nullable", of: type };
}

/** What is left once null is ruled out: `Node?` → `Node`. */
export function nonNull(type: Type): Type {
  return type.kind === "Nullable" ? type.of : type;
}

/** Whether a value of this type may be null (a platform type `T!` too). */
export const canBeNull = (type: Type) => type.kind === "Nullable" || type.kind === "Null";

/** A type that a Kotlin program must check for null before using it: `T?`, not `T!`. */
export const mustCheckNull = (type: Type) => (type.kind === "Nullable" && !type.platform) || type.kind === "Null";

const PRIMITIVES: Record<string, Type> = { Int: INT, Double: DOUBLE, Boolean: BOOLEAN, Char: CHAR, String: STRING };
export const COLLECTIONS: CollectionKind[] = ["List", "MutableList", "ArrayDeque"];
const SETS: SetKind[] = ["Set", "MutableSet"];
const MAPS: MapKind[] = ["Map", "MutableMap"];

/** The type a simple type name stands for, or undefined if 마중 does not know it. */
export function typeNamed(name: string): Type | undefined {
  return Object.hasOwn(PRIMITIVES, name) ? PRIMITIVES[name] : undefined;
}

export const isCollectionName = (name: string): name is CollectionKind => (COLLECTIONS as string[]).includes(name);
export const isSetName = (name: string): name is SetKind => (SETS as string[]).includes(name);
export const isMapName = (name: string): name is MapKind => (MAPS as string[]).includes(name);
/** Every standard type that takes `<...>`. */
export const isGenericStandardName = (name: string) => isCollectionName(name) || isSetName(name) || isMapName(name);

export const collection = (kind: ElemKind, elem: Type): Type => ({ kind, elem });
export const mapOf = (kind: MapKind, key: Type, value: Type): Type => ({ kind, key, value });

/** A list: List, MutableList or ArrayDeque. These have [i] and an order. */
export function isCollection(type: Type): type is { kind: CollectionKind; elem: Type } {
  return isCollectionName(type.kind);
}

export function isSet(type: Type): type is { kind: SetKind; elem: Type } {
  return isSetName(type.kind);
}

export function isMap(type: Type): type is { kind: MapKind; key: Type; value: Type } {
  return isMapName(type.kind);
}

/** Anything with elements to go over, look into with `in`, and print as `[...]`. */
export function hasElems(type: Type): type is { kind: ElemKind; elem: Type } {
  return isCollection(type) || isSet(type) || type.kind === "Collection";
}

/** Kotlin's spelling: `Int`, `MutableList<Int>`, `MutableMap<String, Int>`, `Box<T>`. */
export function typeName(type: Type): string {
  if (type.kind === "Nullable") return `${typeName(type.of)}${type.platform ? "!" : "?"}`;
  if (type.kind === "Null") return "Nothing?";
  if (type.kind === "PriorityQueue" || type.kind === "Comparator") return `${type.kind}<${typeName(type.elem)}>`;
  if (hasElems(type)) return `${type.kind}<${typeName(type.elem)}>`;
  if (isMap(type)) return `${type.kind}<${typeName(type.key)}, ${typeName(type.value)}>`;
  if (type.kind === "Class") return type.args.length ? `${type.name}<${type.args.map(typeName).join(", ")}>` : type.name;
  if (type.kind === "TypeParam") return type.name;
  return type.kind;
}

export function sameType(a: Type, b: Type): boolean {
  return typeName(a) === typeName(b);
}

/** `type` with each type parameter replaced by what `bindings` says it stands for. */
export function substitute(type: Type, bindings: Map<string, Type>): Type {
  switch (type.kind) {
    case "TypeParam":
      return bindings.get(type.name) ?? type;
    case "Class":
      return { ...type, args: type.args.map((arg) => substitute(arg, bindings)) };
    case "Map":
    case "MutableMap":
      return { kind: type.kind, key: substitute(type.key, bindings), value: substitute(type.value, bindings) };
    case "Nullable": {
      const inner = substitute(type.of, bindings);
      return inner.kind === "Nullable" || inner.kind === "Null" ? inner : { ...type, of: inner };
    }
    case "PriorityQueue":
    case "Comparator":
      return { kind: type.kind, elem: substitute(type.elem, bindings) };
    default:
      return hasElems(type) ? { kind: type.kind, elem: substitute(type.elem, bindings) } : type;
  }
}

export function classType(shape: ClassShape, args: Type[]): ClassType {
  return { kind: "Class", name: shape.name, shape, args };
}

/** The class's own type parameters, mapped to the arguments this type gives them. */
export function bindingsOf(type: ClassType): Map<string, Type> {
  return new Map(type.shape.typeParams.map((name, i) => [name, type.args[i] ?? { kind: "TypeParam", name }]));
}

/** The parent class and interfaces of a class type, with its type arguments passed on. */
export function directSupertypes(type: ClassType): ClassType[] {
  const bindings = bindingsOf(type);
  const supers: ClassType[] = [];
  if (type.shape.parent) supers.push(classType(type.shape.parent, type.shape.parentArgs.map((arg) => substitute(arg, bindings))));
  for (const each of type.shape.interfaces) supers.push(classType(each.shape, each.args.map((arg) => substitute(arg, bindings))));
  return supers;
}

/** `type` seen as `target`, one of its ancestors (Box<Int> as seen from Counted<Int>), nearest first. */
export function asSupertype(type: ClassType, target: ClassShape): ClassType | undefined {
  const queue = [type];
  while (queue.length > 0) {
    const next = queue.shift()!;
    if (next.shape === target || next.name === target.name) return next;
    queue.push(...directSupertypes(next));
  }
  return undefined;
}

const rankIn = <K extends string>(chain: K[], kind: K) => chain.indexOf(kind);

/**
 * Kotlin's subtyping for 마중's types: a class is its parents and interfaces (type arguments must
 * match), ArrayDeque ⊂ MutableList ⊂ List, MutableSet ⊂ Set, MutableMap ⊂ Map, and every list and
 * set is a Collection. List, Set, Collection and the values of Map take a subtype inside (`out`).
 */
export function isSubtype(sub: Type, sup: Type): boolean {
  if (sameType(sub, sup)) return true;
  if (sub.kind === "Null") return sup.kind === "Nullable";
  // A platform type T! goes where a T or a T? does (Kotlin checks it at run time).
  if (sub.kind === "Nullable" && sub.platform) return isSubtype(sub.of, nonNull(sup));
  if (sup.kind === "Nullable") return isSubtype(nonNull(sub), sup.of);
  if (sub.kind === "Nullable") return false;
  if (sub.kind === "Class" && sup.kind === "Class") {
    const seen = asSupertype(sub, sup.shape);
    return seen !== undefined && seen.args.length === sup.args.length && seen.args.every((arg, i) => sameType(arg, sup.args[i]!));
  }
  if (hasElems(sub) && sup.kind === "Collection") return isSubtype(sub.elem, sup.elem);
  if (isCollection(sub) && isCollection(sup)) {
    if (rankIn(COLLECTIONS, sub.kind) < rankIn(COLLECTIONS, sup.kind)) return false;
    return sup.kind === "List" ? isSubtype(sub.elem, sup.elem) : sameType(sub.elem, sup.elem);
  }
  if (isSet(sub) && isSet(sup)) {
    if (rankIn(SETS, sub.kind) < rankIn(SETS, sup.kind)) return false;
    return sup.kind === "Set" ? isSubtype(sub.elem, sup.elem) : sameType(sub.elem, sup.elem);
  }
  if (isMap(sub) && isMap(sup)) {
    if (rankIn(MAPS, sub.kind) < rankIn(MAPS, sup.kind)) return false;
    return sameType(sub.key, sup.key) && (sup.kind === "Map" ? isSubtype(sub.value, sup.value) : sameType(sub.value, sup.value));
  }
  return false;
}

/**
 * One type that all of these are, as Kotlin works out for `listOf(a, b)` or the branches of an `if`:
 * the same type, or for classes the nearest parent or interface they share. Undefined if there is none.
 */
export function commonType(types: Type[]): Type | undefined {
  // null and T? join the others as T?: listOf(1, null) is a List<Int?>.
  if (types.some(canBeNull)) {
    const rest = types.filter((type) => type.kind !== "Null").map(nonNull);
    if (rest.length === 0) return NULL;
    const common = commonType(rest);
    return common && nullable(common);
  }
  const [first, ...rest] = types;
  if (!first) return undefined;
  if (rest.every((type) => isSubtype(type, first))) return first;
  if (first.kind !== "Class") return undefined;
  const queue = directSupertypes(first);
  while (queue.length > 0) {
    const candidate = queue.shift()!;
    if (types.every((type) => isSubtype(type, candidate))) return candidate;
    queue.push(...directSupertypes(candidate));
  }
  return undefined;
}

export const isNumber = (type: Type) => type.kind === "Int" || type.kind === "Double";

/** Types `sorted()` and `<` know how to order. */
export const isOrdered = (type: Type) => isNumber(type) || type.kind === "Char" || type.kind === "String";

const KO: Record<string, string> = {
  Int: "정수",
  Double: "소수",
  Boolean: "참/거짓",
  Char: "문자",
  String: "문자열",
  Unit: "값 없음",
  List: "목록",
  MutableList: "바꿀 수 있는 목록",
  ArrayDeque: "덱",
  Set: "집합",
  MutableSet: "바꿀 수 있는 집합",
  Map: "맵",
  MutableMap: "바꿀 수 있는 맵",
  Collection: "모음",
  IntRange: "범위",
  TypeParam: "타입 매개변수",
  Null: "null",
  PriorityQueue: "우선순위 큐",
  Comparator: "비교 기준",
};

/** Kotlin's name with a Korean hint, for error messages: `Int(정수)`, `MutableList<Int>(바꿀 수 있는 목록)`. */
export function typeNameKo(type: Type): string {
  if (type.kind === "Nullable") {
    const inner = typeNameKo(type.of);
    return `${typeName(type)}(null일 수도 있는 ${inner.slice(typeName(type.of).length + 1, -1)})`;
  }
  const hint = type.kind === "Class" ? (type.shape.isInterface ? "인터페이스" : "클래스") : KO[type.kind];
  return `${typeName(type)}(${hint})`;
}

/** Top-level functions of the standard library that 마중 knows, other than the collection makers. */
export type BuiltinFunction = { name: string; minArgs: number; maxArgs: number; returns: Type };

export const BUILTIN_FUNCTIONS: Record<string, BuiltinFunction> = {
  println: { name: "println", minArgs: 0, maxArgs: 1, returns: UNIT },
  print: { name: "print", minArgs: 1, maxArgs: 1, returns: UNIT },
};

/** Functions that make a collection, and the collection they make. */
export const COLLECTION_MAKERS: Record<string, CollectionKind | "MutableSet" | "MutableMap"> = {
  listOf: "List",
  mutableListOf: "MutableList",
  ArrayDeque: "ArrayDeque",
  mutableSetOf: "MutableSet",
  mutableMapOf: "MutableMap",
};

/** maxOf and minOf take two numbers of the same type. */
export const NUMBER_PAIRS = new Set(["maxOf", "minOf"]);

/**
 * Members of the standard types that 마중 opens. `owner` is where Kotlin declares it, so a member of
 * List is found on MutableList and ArrayDeque too. `E` is the element type, `K` and `V` a map's.
 */
export type Member = {
  owner: CollectionKind | SetKind | MapKind | "Collection" | "String" | "PriorityQueue";
  name: string;
  property: boolean;
  params: ("E" | "K" | "V" | "Int" | "String")[];
  /**
   * `VOrNothing` is `V?` from level 9 and no value before it (D-69). `PlatformE` is a Java method's
   * `E!`. `KeyType` is whatever the lambda gives back (sortedBy), `MapList` a list of it (map).
   */
  returns:
    | "E" | "V" | "Int" | "Boolean" | "Unit" | "IntRange" | "ListOfString" | "ListOfE" | "SetOfK" | "CollectionOfV"
    | "VOrNothing" | "NullableV" | "PlatformE";
  /** The lambda a member takes last: what it is given, and what it must give back. */
  lambda?: { gives: "E" | "Int"; wants: "Boolean" | "Unit" | "Number" | "Ordered" | "Any" };
};

export const MEMBERS: Member[] = [
  { owner: "List", name: "size", property: true, params: [], returns: "Int" },
  { owner: "List", name: "indices", property: true, params: [], returns: "IntRange" },
  { owner: "List", name: "isEmpty", property: false, params: [], returns: "Boolean" },
  { owner: "List", name: "isNotEmpty", property: false, params: [], returns: "Boolean" },
  { owner: "List", name: "contains", property: false, params: ["E"], returns: "Boolean" },
  { owner: "List", name: "first", property: false, params: [], returns: "E" },
  { owner: "List", name: "last", property: false, params: [], returns: "E" },
  { owner: "List", name: "sorted", property: false, params: [], returns: "ListOfE" },
  { owner: "List", name: "sortedDescending", property: false, params: [], returns: "ListOfE" },
  { owner: "MutableList", name: "add", property: false, params: ["E"], returns: "Boolean" },
  { owner: "MutableList", name: "removeAt", property: false, params: ["Int"], returns: "E" },
  { owner: "MutableList", name: "clear", property: false, params: [], returns: "Unit" },
  { owner: "ArrayDeque", name: "addLast", property: false, params: ["E"], returns: "Unit" },
  { owner: "ArrayDeque", name: "addFirst", property: false, params: ["E"], returns: "Unit" },
  { owner: "ArrayDeque", name: "removeLast", property: false, params: [], returns: "E" },
  { owner: "ArrayDeque", name: "removeFirst", property: false, params: [], returns: "E" },
  { owner: "Collection", name: "size", property: true, params: [], returns: "Int" },
  { owner: "Collection", name: "isEmpty", property: false, params: [], returns: "Boolean" },
  { owner: "Collection", name: "isNotEmpty", property: false, params: [], returns: "Boolean" },
  { owner: "Collection", name: "contains", property: false, params: ["E"], returns: "Boolean" },
  { owner: "Set", name: "size", property: true, params: [], returns: "Int" },
  { owner: "Set", name: "isEmpty", property: false, params: [], returns: "Boolean" },
  { owner: "Set", name: "isNotEmpty", property: false, params: [], returns: "Boolean" },
  { owner: "Set", name: "contains", property: false, params: ["E"], returns: "Boolean" },
  { owner: "MutableSet", name: "add", property: false, params: ["E"], returns: "Boolean" },
  { owner: "MutableSet", name: "remove", property: false, params: ["E"], returns: "Boolean" },
  { owner: "MutableSet", name: "clear", property: false, params: [], returns: "Unit" },
  { owner: "Map", name: "size", property: true, params: [], returns: "Int" },
  { owner: "Map", name: "keys", property: true, params: [], returns: "SetOfK" },
  { owner: "Map", name: "values", property: true, params: [], returns: "CollectionOfV" },
  { owner: "Map", name: "isEmpty", property: false, params: [], returns: "Boolean" },
  { owner: "Map", name: "isNotEmpty", property: false, params: [], returns: "Boolean" },
  { owner: "Map", name: "containsKey", property: false, params: ["K"], returns: "Boolean" },
  { owner: "Map", name: "getOrDefault", property: false, params: ["K", "V"], returns: "V" },
  { owner: "Map", name: "get", property: false, params: ["K"], returns: "NullableV" },
  // Kotlin's remove gives back the value or null; until null (level 9) 마중 lets it give nothing (D-69).
  { owner: "MutableMap", name: "remove", property: false, params: ["K"], returns: "VOrNothing" },
  { owner: "MutableMap", name: "clear", property: false, params: [], returns: "Unit" },
  // Level 10: members that take a lambda. On every Collection, so on lists and sets too.
  { owner: "Collection", name: "filter", property: false, params: [], returns: "ListOfE", lambda: { gives: "E", wants: "Boolean" } },
  { owner: "Collection", name: "map", property: false, params: [], returns: "ListOfE", lambda: { gives: "E", wants: "Any" } },
  { owner: "Collection", name: "forEach", property: false, params: [], returns: "Unit", lambda: { gives: "E", wants: "Unit" } },
  { owner: "Collection", name: "any", property: false, params: [], returns: "Boolean", lambda: { gives: "E", wants: "Boolean" } },
  { owner: "Collection", name: "all", property: false, params: [], returns: "Boolean", lambda: { gives: "E", wants: "Boolean" } },
  { owner: "Collection", name: "count", property: false, params: [], returns: "Int", lambda: { gives: "E", wants: "Boolean" } },
  { owner: "Collection", name: "sumOf", property: false, params: [], returns: "E", lambda: { gives: "E", wants: "Number" } },
  { owner: "Collection", name: "sortedBy", property: false, params: [], returns: "ListOfE", lambda: { gives: "E", wants: "Ordered" } },
  { owner: "Collection", name: "sortedByDescending", property: false, params: [], returns: "ListOfE", lambda: { gives: "E", wants: "Ordered" } },
  { owner: "Collection", name: "take", property: false, params: ["Int"], returns: "ListOfE" },
  { owner: "PriorityQueue", name: "size", property: true, params: [], returns: "Int" },
  { owner: "PriorityQueue", name: "isEmpty", property: false, params: [], returns: "Boolean" },
  { owner: "PriorityQueue", name: "isNotEmpty", property: false, params: [], returns: "Boolean" },
  { owner: "PriorityQueue", name: "add", property: false, params: ["E"], returns: "Boolean" },
  { owner: "PriorityQueue", name: "poll", property: false, params: [], returns: "PlatformE" },
  { owner: "PriorityQueue", name: "peek", property: false, params: [], returns: "PlatformE" },
  { owner: "String", name: "length", property: true, params: [], returns: "Int" },
  { owner: "String", name: "split", property: false, params: ["String"], returns: "ListOfString" },
  { owner: "String", name: "toInt", property: false, params: [], returns: "Int" },
];

/** The member `name` of a value of this type, looking up through each type's chain (List ← MutableList ← ArrayDeque). */
export function findMember(type: Type, name: string): Member | undefined {
  let reach: Member["owner"][];
  if (type.kind === "String") reach = ["String"];
  else if (isCollection(type)) reach = COLLECTIONS.slice(0, COLLECTIONS.indexOf(type.kind) + 1);
  else if (isSet(type)) reach = SETS.slice(0, SETS.indexOf(type.kind) + 1);
  else if (isMap(type)) reach = MAPS.slice(0, MAPS.indexOf(type.kind) + 1);
  else if (type.kind === "Collection") reach = ["Collection"];
  else if (type.kind === "PriorityQueue") reach = ["PriorityQueue"];
  else return undefined;
  // Lists and sets are Collections too: what Collection has, they have.
  if (hasElems(type)) reach = [...reach, "Collection"];
  return MEMBERS.find((m) => reach.includes(m.owner) && m.name === name);
}
