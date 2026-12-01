import type { ConcatPart, IrExpr, IrProgram, IrStmt } from "./ir.ts";
import { RUNTIME } from "./runtime.ts";

/** One line of the generated JavaScript and the source line it came from. */
export type LineMapEntry = { jsLine: number; sourceLine: number };

export type Generated = { js: string; lineMap: LineMapEntry[] };

/**
 * Kotlin names that JavaScript does not allow for a variable, and names the generated code itself uses.
 * Such a variable gets a `$` at the end; Kotlin names cannot hold `$`, so nothing clashes (DESIGN 8).
 */
const RENAMED = new Set([
  "arguments", "await", "case", "catch", "const", "debugger", "default", "delete", "do", "enum", "eval",
  "export", "extends", "finally", "function", "implements", "instanceof", "let", "new", "package",
  "private", "protected", "public", "static", "switch", "throw", "try", "typeof", "undefined", "void",
  "with", "yield", "NaN", "Infinity", "Math", "__mj",
]);

export const jsName = (name: string) => (RENAMED.has(name) ? `${name}$` : name);

/** IR → JavaScript: `"use strict"`, the runtime, then the program wrapped in a function. */
export function generate(program: IrProgram): Generated {
  const lines: string[] = ['"use strict";', ...RUNTIME.trimEnd().split("\n"), "(function () {"];
  const lineMap: LineMapEntry[] = [];

  const statement = (stmt: IrStmt, indent: string) => {
    lineMap.push({ jsLine: lines.length + 1, sourceLine: stmt.span.line });
    lines.push(indent + statementText(stmt));
  };
  for (const stmt of program.body) statement(stmt, "  ");

  lines.push("})();", "__mj.end();", "");
  return { js: lines.join("\n"), lineMap };
}

function statementText(stmt: IrStmt): string {
  switch (stmt.kind) {
    case "Declare":
      return `${stmt.mutable ? "let" : "const"} ${jsName(stmt.name)} = ${expr(stmt.value)};`;
    case "Assign":
      return `${jsName(stmt.name)} = ${expr(stmt.value)};`;
    case "Eval":
      return `${expr(stmt.expr)};`;
  }
}

const ATOMS = new Set(["Int", "Double", "Boolean", "Char", "Local", "CallBuiltin", "IntMul", "IntDiv", "IntRem"]);

/** An operand inside a larger expression, in parentheses unless it cannot be split. */
const operand = (e: IrExpr): string => {
  const text = expr(e);
  return ATOMS.has(e.kind) && !(e.kind === "Int" && e.value < 0) ? text : `(${text})`;
};

/** A value turned into text the way Kotlin prints it. */
const asText = (e: IrExpr): string => (e.type === "String" ? expr(e) : `__mj.str(${expr(e)}, "${e.type}")`);

function expr(e: IrExpr): string {
  const at = `${e.span.line}, ${e.span.column}`;
  switch (e.kind) {
    case "Int":
    case "Double":
      return Object.is(e.value, -0) ? "-0" : String(e.value);
    case "Boolean":
      return String(e.value);
    case "Char":
      return JSON.stringify(e.value);
    case "Local":
      return jsName(e.name);
    // Int keeps to 32 bits the way Kotlin's does (D-20).
    case "IntAdd":
      return `(${operand(e.left)} + ${operand(e.right)}) | 0`;
    case "IntSub":
      return `(${operand(e.left)} - ${operand(e.right)}) | 0`;
    case "IntMul":
      return `Math.imul(${expr(e.left)}, ${expr(e.right)})`;
    case "IntDiv":
      return `__mj.idiv(${expr(e.left)}, ${expr(e.right)}, ${at})`;
    case "IntRem":
      return `__mj.irem(${expr(e.left)}, ${expr(e.right)}, ${at})`;
    case "IntNeg":
      return e.operand.kind === "Int" ? `-${e.operand.value}` : `(-${operand(e.operand)}) | 0`;
    case "DoubleAdd":
      return `${operand(e.left)} + ${operand(e.right)}`;
    case "DoubleSub":
      return `${operand(e.left)} - ${operand(e.right)}`;
    case "DoubleMul":
      return `${operand(e.left)} * ${operand(e.right)}`;
    case "DoubleDiv":
      return `${operand(e.left)} / ${operand(e.right)}`;
    case "DoubleRem":
      return `${operand(e.left)} % ${operand(e.right)}`;
    case "DoubleNeg":
      return `-${operand(e.operand)}`;
    case "Concat":
      return concat(e.parts);
    case "CallBuiltin": {
      const arg = e.args[0];
      return `__mj.${e.name}(${arg ? asText(arg) : '""'})`;
    }
  }
}

function concat(parts: ConcatPart[]): string {
  if (parts.length === 0) return '""';
  const texts = parts.map((part) => (part.kind === "Text" ? JSON.stringify(part.value) : operandText(part.value)));
  // A lone non-text value still has to come out as a string.
  return texts.length === 1 && parts[0]!.kind === "Value" && parts[0]!.value.type === "String" ? texts[0]! : texts.join(" + ");
}

const operandText = (e: IrExpr): string => (e.type === "String" && !ATOMS.has(e.kind) ? `(${asText(e)})` : asText(e));
