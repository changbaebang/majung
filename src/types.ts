// Types the checker works with, written the way Kotlin writes them.

export type Type =
  | { kind: "Int" }
  | { kind: "Double" }
  | { kind: "Boolean" }
  | { kind: "Char" }
  | { kind: "String" }
  | { kind: "Unit" };

export const INT: Type = { kind: "Int" };
export const DOUBLE: Type = { kind: "Double" };
export const BOOLEAN: Type = { kind: "Boolean" };
export const CHAR: Type = { kind: "Char" };
export const STRING: Type = { kind: "String" };
export const UNIT: Type = { kind: "Unit" };

const BY_NAME: Record<string, Type> = { Int: INT, Double: DOUBLE, Boolean: BOOLEAN, Char: CHAR, String: STRING };

/** The type a simple type name stands for, or undefined if 마중 does not know it. */
export function typeNamed(name: string): Type | undefined {
  return Object.hasOwn(BY_NAME, name) ? BY_NAME[name] : undefined;
}

export function typeName(type: Type): string {
  return type.kind;
}

export function sameType(a: Type, b: Type): boolean {
  return a.kind === b.kind;
}

export const isNumber = (type: Type) => type.kind === "Int" || type.kind === "Double";

/** Kotlin's names in Korean, for error messages. */
export function typeNameKo(type: Type): string {
  const ko: Record<Type["kind"], string> = {
    Int: "Int(정수)",
    Double: "Double(소수)",
    Boolean: "Boolean(참/거짓)",
    Char: "Char(문자)",
    String: "String(문자열)",
    Unit: "Unit(값 없음)",
  };
  return ko[type.kind];
}

/** Top-level functions of the standard library that 마중 knows. */
export type BuiltinFunction = { name: string; minArgs: number; maxArgs: number; returns: Type };

export const BUILTIN_FUNCTIONS: Record<string, BuiltinFunction> = {
  println: { name: "println", minArgs: 0, maxArgs: 1, returns: UNIT },
  print: { name: "print", minArgs: 1, maxArgs: 1, returns: UNIT },
};
