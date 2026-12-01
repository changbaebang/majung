// Types the checker works with, written the way Kotlin writes them.

export type Primitive = { kind: "Int" } | { kind: "Double" } | { kind: "Boolean" } | { kind: "Char" } | { kind: "String" } | { kind: "Unit" };

/** List is read-only; MutableList can change; ArrayDeque is a MutableList with both ends open. */
export type CollectionKind = "List" | "MutableList" | "ArrayDeque";

/** What the type system needs to know about a class the program declares: its name and parent. */
export type ClassShape = { name: string; parent: ClassShape | null };

export type Type = Primitive | { kind: CollectionKind; elem: Type } | { kind: "IntRange" } | { kind: "Class"; name: string; shape: ClassShape };

export const INT: Type = { kind: "Int" };
export const DOUBLE: Type = { kind: "Double" };
export const BOOLEAN: Type = { kind: "Boolean" };
export const CHAR: Type = { kind: "Char" };
export const STRING: Type = { kind: "String" };
export const UNIT: Type = { kind: "Unit" };
export const INT_RANGE: Type = { kind: "IntRange" };

const PRIMITIVES: Record<string, Type> = { Int: INT, Double: DOUBLE, Boolean: BOOLEAN, Char: CHAR, String: STRING };
export const COLLECTIONS: CollectionKind[] = ["List", "MutableList", "ArrayDeque"];

/** The type a simple type name stands for, or undefined if 마중 does not know it. */
export function typeNamed(name: string): Type | undefined {
  return Object.hasOwn(PRIMITIVES, name) ? PRIMITIVES[name] : undefined;
}

export const isCollectionName = (name: string): name is CollectionKind => (COLLECTIONS as string[]).includes(name);

export const collection = (kind: CollectionKind, elem: Type): Type => ({ kind, elem });

export function isCollection(type: Type): type is { kind: CollectionKind; elem: Type } {
  return isCollectionName(type.kind);
}

/** Kotlin's spelling: `Int`, `MutableList<Int>`, `List<List<String>>`. */
export function typeName(type: Type): string {
  if (isCollection(type)) return `${type.kind}<${typeName(type.elem)}>`;
  return type.kind === "Class" ? type.name : type.kind;
}

export function sameType(a: Type, b: Type): boolean {
  return typeName(a) === typeName(b);
}

/** ArrayDeque is a MutableList, which is a List. List<out E> also takes a list of a subtype. */
export function isSubtype(sub: Type, sup: Type): boolean {
  if (sameType(sub, sup)) return true;
  if (sub.kind === "Class" && sup.kind === "Class") {
    for (let shape: ClassShape | null = sub.shape; shape; shape = shape.parent) if (shape.name === sup.name) return true;
    return false;
  }
  if (!isCollection(sub) || !isCollection(sup)) return false;
  const rank = (kind: CollectionKind) => COLLECTIONS.indexOf(kind);
  if (rank(sub.kind) < rank(sup.kind)) return false;
  return sup.kind === "List" ? isSubtype(sub.elem, sup.elem) : sameType(sub.elem, sup.elem);
}

/**
 * One type that all of these are, as Kotlin works out for `listOf(a, b)` or the branches of an `if`:
 * the same type, or for classes the nearest parent they share. Undefined if there is none.
 */
export function commonType(types: Type[]): Type | undefined {
  const [first, ...rest] = types;
  if (!first) return undefined;
  if (rest.every((type) => isSubtype(type, first))) return first;
  if (first.kind !== "Class") return undefined;
  for (let shape = first.shape.parent; shape; shape = shape.parent) {
    const candidate: Type = { kind: "Class", name: shape.name, shape };
    if (types.every((type) => isSubtype(type, candidate))) return candidate;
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
  IntRange: "범위",
  Class: "클래스",
};

/** Kotlin's name with a Korean hint, for error messages: `Int(정수)`, `MutableList<Int>(바꿀 수 있는 목록)`. */
export function typeNameKo(type: Type): string {
  return `${typeName(type)}(${KO[type.kind]})`;
}

/** Top-level functions of the standard library that 마중 knows, other than the list makers. */
export type BuiltinFunction = { name: string; minArgs: number; maxArgs: number; returns: Type };

export const BUILTIN_FUNCTIONS: Record<string, BuiltinFunction> = {
  println: { name: "println", minArgs: 0, maxArgs: 1, returns: UNIT },
  print: { name: "print", minArgs: 1, maxArgs: 1, returns: UNIT },
};

/** Functions that make a collection, and the collection they make. */
export const COLLECTION_MAKERS: Record<string, CollectionKind> = {
  listOf: "List",
  mutableListOf: "MutableList",
  ArrayDeque: "ArrayDeque",
};

/** maxOf and minOf take two numbers of the same type. */
export const NUMBER_PAIRS = new Set(["maxOf", "minOf"]);

/**
 * Members of the standard types that 마중 opens. `owner` is where Kotlin declares it, so a member of
 * List is found on MutableList and ArrayDeque too. `E` stands for the element type.
 */
export type Member = {
  owner: CollectionKind | "String";
  name: string;
  property: boolean;
  params: ("E" | "Int" | "String")[];
  returns: "E" | "Int" | "Boolean" | "Unit" | "IntRange" | "ListOfString" | "ListOfE";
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
  { owner: "String", name: "length", property: true, params: [], returns: "Int" },
  { owner: "String", name: "split", property: false, params: ["String"], returns: "ListOfString" },
  { owner: "String", name: "toInt", property: false, params: [], returns: "Int" },
];

/** The member `name` of a value of this type, looking up through List ← MutableList ← ArrayDeque. */
export function findMember(type: Type, name: string): Member | undefined {
  if (type.kind === "String") return MEMBERS.find((m) => m.owner === "String" && m.name === name);
  if (!isCollection(type)) return undefined;
  const reach = COLLECTIONS.slice(0, COLLECTIONS.indexOf(type.kind) + 1);
  return MEMBERS.find((m) => m.owner !== "String" && reach.includes(m.owner) && m.name === name);
}
