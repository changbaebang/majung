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
    title: "목록, 스택과 큐",
    script: true,
    requireVarTypes: true,
    syntax: ["typeArgs", "index", "member", "forCollection"],
    api: [
      "listOf", "mutableListOf", "maxOf", "minOf",
      // 마중 structures (D-115): their members come with them.
      "Stack", "Queue", "Grid",
      "List.size", "List.indices", "List.isEmpty", "List.isNotEmpty", "List.contains",
      "List.first", "List.last", "List.sorted", "List.sortedDescending",
      "MutableList.add", "MutableList.removeAt", "MutableList.clear",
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
    title: "제네릭, 표와 세기",
    script: false,
    requireVarTypes: false,
    syntax: ["generics", "in"],
    api: [
      "Table", "Counter",
      "Collection.size", "Collection.isEmpty", "Collection.isNotEmpty", "Collection.contains",
    ],
  },
  {
    level: 9,
    title: "참조와 null",
    script: false,
    requireVarTypes: false,
    syntax: ["nullable", "safeCall", "elvis"],
    api: [],
  },
  {
    level: 10,
    title: "람다와 Kotlin 스타일",
    script: false,
    requireVarTypes: false,
    syntax: ["lambda", "import"],
    api: [
      "repeat", "compareBy", "Heap",
      "Collection.filter", "Collection.map", "Collection.forEach", "Collection.any", "Collection.all", "Collection.count",
      "Collection.sumOf", "Collection.sortedBy", "Collection.sortedByDescending", "Collection.take",
    ],
  },
];

/**
 * Kotlin's collections that 마중 structures hold (D-114). No level opens them: only a structure's own
 * source uses them, and the semantics examples that pin how they behave (D-122). Each names the
 * structure a learner uses instead. Their members (`ArrayDeque.addLast`) go with them.
 */
/** Each with the structure to use instead, its particle included. */
export const KOTLIN_COLLECTIONS: Record<string, string> = {
  ArrayDeque: "Stack이나 Queue를",
  mutableMapOf: "Table이나 Counter를",
  mutableSetOf: "Table<K, Boolean>을",
  PriorityQueue: "Heap을",
  Map: "Table이나 Counter를",
  MutableMap: "Table이나 Counter를",
  Set: "Table<K, Boolean>을",
  MutableSet: "Table<K, Boolean>을",
};

/** Kotlin API that only a structure's own source writes, with no structure in its place (D-118). */
export const STRUCTURE_ONLY = ["MutableList"];

/** The structure to use instead, if an API name is Kotlin's collection or a member of one (`Map.get`). */
export function kotlinCollection(name: string): string | undefined {
  return KOTLIN_COLLECTIONS[name.split(".")[0]!];
}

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
