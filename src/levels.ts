// The one table that says which Kotlin syntax and API each level opens (D-14).
// No other file writes a level number; they ask this file.

export type Feature =
  // 1
  | "val"
  | "var"
  | "compoundAssign"
  | "templates"
  // 2
  | "if"
  | "while"
  | "for"
  | "range"
  | "break"
  | "continue"
  | "comparison"
  | "logic"
  // 3
  | "fun"
  | "when"
  // 4
  | "typeArgs"
  | "index"
  | "member"
  | "forCollection"
  // 5
  | "main"
  | "class"
  | "this"
  | "private"
  | "inferVarTypes"
  // 6
  | "open"
  | "override"
  | "super"
  | "protected"
  // 7
  | "interface"
  | "abstract"
  // 8
  | "generics"
  | "in"
  // 9
  | "nullable"
  | "safeCall"
  | "elvis"
  // 10
  | "lambda"
  | "import";

export type LevelDef = {
  level: number;
  title: string;
  /** Statements at the top of the file, without `fun main()` (a Kotlin script). */
  script: boolean;
  /** Every `val` and `var` must write its type (D-9). */
  requireVarTypes: boolean;
  /** Syntax this level opens. */
  syntax: Feature[];
  /** Standard API this level opens: top-level functions by name, members as `Type.name`. */
  api: string[];
};

export const LEVELS: LevelDef[] = [
  {
    level: 1,
    title: "값과 출력",
    script: true,
    requireVarTypes: true,
    syntax: ["val", "var", "compoundAssign", "templates"],
    api: ["println", "print"],
  },
  {
    level: 2,
    title: "조건과 반복",
    script: true,
    requireVarTypes: true,
    syntax: ["if", "while", "for", "range", "break", "continue", "comparison", "logic"],
    api: [],
  },
  { level: 3, title: "함수", script: true, requireVarTypes: true, syntax: ["fun", "when"], api: [] },
  {
    level: 4,
    title: "목록과 덱",
    script: true,
    requireVarTypes: true,
    syntax: ["typeArgs", "index", "member", "forCollection"],
    api: [
      "listOf", "mutableListOf", "ArrayDeque", "maxOf", "minOf",
      // 마중 structures (D-115): their members come with them.
      "Stack", "Queue", "Grid",
      "List.size", "List.indices", "List.isEmpty", "List.isNotEmpty", "List.contains",
      "List.first", "List.last", "List.sorted", "List.sortedDescending",
      "MutableList.add", "MutableList.removeAt", "MutableList.clear",
      "ArrayDeque.addLast", "ArrayDeque.addFirst", "ArrayDeque.removeLast", "ArrayDeque.removeFirst",
      "String.length", "String.split", "String.toInt",
    ],
  },
  {
    level: 5,
    title: "main과 클래스",
    script: false,
    requireVarTypes: false,
    syntax: ["main", "class", "this", "private", "inferVarTypes"],
    api: [],
  },
  {
    level: 6,
    title: "상속",
    script: false,
    requireVarTypes: false,
    syntax: ["open", "override", "super", "protected"],
    api: [],
  },
  { level: 7, title: "인터페이스", script: false, requireVarTypes: false, syntax: ["interface", "abstract"], api: [] },
  {
    level: 8,
    title: "제네릭, 맵과 집합",
    script: false,
    requireVarTypes: false,
    syntax: ["generics", "in"],
    api: [
      "mutableMapOf", "mutableSetOf", "Table", "Counter",
      "Collection.size", "Collection.isEmpty", "Collection.isNotEmpty", "Collection.contains",
      "Set.size", "Set.isEmpty", "Set.isNotEmpty", "Set.contains",
      "MutableSet.add", "MutableSet.remove", "MutableSet.clear",
      "Map.size", "Map.keys", "Map.values", "Map.isEmpty", "Map.isNotEmpty", "Map.containsKey", "Map.getOrDefault",
      "MutableMap.remove", "MutableMap.clear",
    ],
  },
  {
    level: 9,
    title: "참조와 null",
    script: false,
    requireVarTypes: false,
    syntax: ["nullable", "safeCall", "elvis"],
    api: ["Map.get"],
  },
  {
    level: 10,
    title: "람다와 Kotlin 스타일",
    script: false,
    requireVarTypes: false,
    syntax: ["lambda", "import"],
    api: [
      "repeat", "compareBy", "PriorityQueue", "Heap",
      "Collection.filter", "Collection.map", "Collection.forEach", "Collection.any", "Collection.all", "Collection.count",
      "Collection.sumOf", "Collection.sortedBy", "Collection.sortedByDescending", "Collection.take",
      "PriorityQueue.size", "PriorityQueue.isEmpty", "PriorityQueue.isNotEmpty", "PriorityQueue.add", "PriorityQueue.poll", "PriorityQueue.peek",
    ],
  },
];

/** The highest level the compiler can handle so far (D-28). Each level's PR raises it. */
export const IMPLEMENTED_LEVEL = 10;

export const LOWEST_LEVEL = 1;
export const HIGHEST_LEVEL = LEVELS.length;

export function levelDef(level: number): LevelDef {
  const def = LEVELS[level - 1];
  if (!def) throw new Error(`no level ${level}`);
  return def;
}

/** The level that opens a feature. */
export function featureLevel(feature: Feature): number {
  return LEVELS.find((def) => def.syntax.includes(feature))!.level;
}

/** The level that opens an API name, or undefined if no level does. */
export function apiLevel(name: string): number | undefined {
  return LEVELS.find((def) => def.api.includes(name))?.level;
}

/** Keywords and operators that only make sense once a feature is open, so errors can say when it comes. */
export const TOKEN_FEATURES: Record<string, Feature> = {
  if: "if",
  else: "if",
  while: "while",
  for: "for",
  break: "break",
  continue: "continue",
  "==": "comparison",
  "!=": "comparison",
  "<": "comparison",
  "<=": "comparison",
  ">": "comparison",
  ">=": "comparison",
  "&&": "logic",
  "||": "logic",
  "!": "logic",
  "..": "range",
  fun: "fun",
  return: "fun",
  when: "when",
  "[": "index",
  ".": "member",
  class: "class",
  this: "this",
  super: "super",
  interface: "interface",
  in: "for",
  null: "nullable",
  "?.": "safeCall",
  "?:": "elvis",
  "?": "nullable",
  import: "import",
  "->": "when",
  "{": "if",
};

/**
 * The level written at the top of a file (D-17): the first `레벨 N` in the comments
 * before the first line of code. Null when there is none.
 */
/**
 * The same source at another level: the number in the comment that readLevel reads changes, or
 * such a comment goes on top when there is none.
 */
export function withLevel(source: string, level: number): string {
  const lines = source.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!.trim();
    if (line === "") continue;
    if (!line.startsWith("//")) break;
    if (/레벨\s*\d+/.test(line)) {
      lines[i] = lines[i]!.replace(/레벨(\s*)\d+/, `레벨$1${level}`);
      return lines.join("\n");
    }
  }
  return `// 레벨 ${level}\n${source}`;
}

export function readLevel(source: string): number | null {
  for (const raw of source.replace(/^﻿/, "").split("\n")) {
    const line = raw.trim();
    if (line === "") continue;
    if (!line.startsWith("//")) return null;
    const match = /레벨\s*(\d+)/.exec(line);
    if (match) return Number(match[1]);
  }
  return null;
}
