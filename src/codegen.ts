import type { ConcatPart, IrBranch, IrExpr, IrProgram, IrStmt } from "./ir.ts";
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

/** Functions live apart from variables in Kotlin, so `val f` and `fun f` can both exist. */
export const funName = (name: string) => `${name}$fun`;

/** IR → JavaScript: `"use strict"`, the runtime, then the program wrapped in a function. */
export function generate(program: IrProgram): Generated {
  const lines: string[] = ['"use strict";', ...RUNTIME.trimEnd().split("\n"), "(function () {"];
  const lineMap: LineMapEntry[] = [];
  new Writer(lines, lineMap).statements(program.body, "  ");
  lines.push("})();", "__mj.end();", "");
  return { js: lines.join("\n"), lineMap };
}

/** Writes statements as lines. Loops need names of their own; `$` keeps them apart from Kotlin names. */
class Writer {
  private loops = 0;

  constructor(
    private readonly lines: string[],
    private readonly lineMap: LineMapEntry[] | null,
  ) {}

  private line(text: string, sourceLine?: number): void {
    if (sourceLine !== undefined && this.lineMap) this.lineMap.push({ jsLine: this.lines.length + 1, sourceLine });
    this.lines.push(text);
  }

  statements(stmts: IrStmt[], indent: string): void {
    for (const stmt of stmts) this.statement(stmt, indent);
  }

  private statement(stmt: IrStmt, indent: string): void {
    const at = stmt.span.line;
    const inner = indent + "  ";
    switch (stmt.kind) {
      case "Declare":
        return this.line(`${indent}${stmt.mutable ? "let" : "const"} ${jsName(stmt.name)} = ${this.expr(stmt.value)};`, at);
      case "Assign":
        return this.line(`${indent}${jsName(stmt.name)} = ${this.expr(stmt.value)};`, at);
      case "Eval":
        return this.line(`${indent}${this.expr(stmt.expr)};`, at);
      case "Break":
        return this.line(`${indent}break;`, at);
      case "Continue":
        return this.line(`${indent}continue;`, at);
      case "Block":
        this.line(`${indent}{`, at);
        this.statements(stmt.body, inner);
        return this.line(`${indent}}`);
      case "Return":
        return this.line(`${indent}return${stmt.value ? ` ${this.expr(stmt.value)}` : ""};`, at);
      case "Function": {
        // Counting calls lets a recursion that never stops end as StackOverflowError with a place.
        const name = JSON.stringify(stmt.name);
        this.line(`${indent}function ${funName(stmt.name)}(${stmt.params.map(jsName).join(", ")}) {`, at);
        this.line(`${inner}__mj.enter(${name}, ${stmt.span.line}, ${stmt.span.column});`);
        this.line(`${inner}try {`);
        const loops = this.loops;
        this.statements(stmt.body, inner + "  ");
        this.loops = loops;
        this.line(`${inner}} finally {`);
        this.line(`${inner}  __mj.leave();`);
        this.line(`${inner}}`);
        return this.line(`${indent}}`);
      }
      case "While":
        this.line(`${indent}while (${this.expr(stmt.cond)}) {`, at);
        this.statements(stmt.body, inner);
        return this.line(`${indent}}`);
      case "If": {
        this.line(`${indent}if (${this.expr(stmt.cond)}) {`, at);
        this.statements(stmt.then, inner);
        let otherwise = stmt.otherwise;
        // else if stays else if instead of an if inside an else.
        while (otherwise?.length === 1 && otherwise[0]!.kind === "If") {
          const next = otherwise[0]!;
          this.line(`${indent}} else if (${this.expr(next.cond)}) {`, next.span.line);
          this.statements(next.then, inner);
          otherwise = next.otherwise;
        }
        if (otherwise) {
          this.line(`${indent}} else {`);
          this.statements(otherwise, inner);
        }
        return this.line(`${indent}}`);
      }
      case "ForRange": {
        // The range is worked out once, in the loop's own names, before the body sees the Kotlin name.
        const n = ++this.loops;
        const [i, end, step] = [`$i${n}`, `$end${n}`, `$step${n}`];
        const check = (e: IrExpr) => `__mj.step(${this.expr(e)}, ${e.span.line}, ${e.span.column})`;
        const init = [`let ${i} = ${this.expr(stmt.start)}`, `${end} = ${this.expr(stmt.end)}`];
        if (stmt.step) init.push(`${step} = ${check(stmt.step)}`);
        const test = { up: "<=", upUntil: "<", down: ">=" }[stmt.direction];
        const move = stmt.direction === "down" ? (stmt.step ? `${i} -= ${step}` : `${i}--`) : stmt.step ? `${i} += ${step}` : `${i}++`;
        this.line(`${indent}for (${init.join(", ")}; ${i} ${test} ${end}; ${move}) {`, at);
        this.line(`${inner}const ${jsName(stmt.name)} = ${i};`);
        this.statements(stmt.body, inner);
        return this.line(`${indent}}`);
      }
    }
  }

  /** A value `if` with nothing to run in its branches is `?:`; otherwise a function called on the spot. */
  private ifValue(cond: IrExpr, then: IrBranch, otherwise: IrBranch): string {
    if (then.body.length === 0 && otherwise.body.length === 0) {
      return `${this.operand(cond)} ? ${this.operand(then.value)} : ${this.operand(otherwise.value)}`;
    }
    const branch = (b: IrBranch) => {
      const lines: string[] = [];
      const writer = new Writer(lines, null);
      writer.statements(b.body, "");
      return [...lines, `return ${this.expr(b.value)};`].join(" ");
    };
    return `(() => { if (${this.expr(cond)}) { ${branch(then)} } else { ${branch(otherwise)} } })()`;
  }

  /** An operand inside a larger expression, in parentheses unless it cannot be split. */
  private operand(e: IrExpr): string {
    const text = this.expr(e);
    return ATOMS.has(e.kind) || (e.kind === "IfValue" && text.startsWith("(() =>")) ? text : `(${text})`;
  }

  /** A value turned into text the way Kotlin prints it. */
  private asText(e: IrExpr): string {
    return e.type === "String" ? this.expr(e) : `__mj.str(${this.expr(e)}, "${e.type}")`;
  }

  expr(e: IrExpr): string {
    const at = `${e.span.line}, ${e.span.column}`;
    const binary = (op: string) => {
      const { left, right } = e as { left: IrExpr; right: IrExpr };
      return `${this.operand(left)} ${op} ${this.operand(right)}`;
    };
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
        return `(${binary("+")}) | 0`;
      case "IntSub":
        return `(${binary("-")}) | 0`;
      case "IntMul":
        return `Math.imul(${this.expr(e.left)}, ${this.expr(e.right)})`;
      case "IntDiv":
        return `__mj.idiv(${this.expr(e.left)}, ${this.expr(e.right)}, ${at})`;
      case "IntRem":
        return `__mj.irem(${this.expr(e.left)}, ${this.expr(e.right)}, ${at})`;
      case "IntNeg":
        return e.operand.kind === "Int" ? `-${e.operand.value}` : `(-${this.operand(e.operand)}) | 0`;
      case "DoubleAdd":
        return binary("+");
      case "DoubleSub":
        return binary("-");
      case "DoubleMul":
        return binary("*");
      case "DoubleDiv":
        return binary("/");
      case "DoubleRem":
        return binary("%");
      case "DoubleNeg":
        return `-${this.operand(e.operand)}`;
      case "Eq":
        return binary("===");
      case "Ne":
        return binary("!==");
      case "Lt":
        return binary("<");
      case "Le":
        return binary("<=");
      case "Gt":
        return binary(">");
      case "Ge":
        return binary(">=");
      case "And":
        return binary("&&");
      case "Or":
        return binary("||");
      case "Not":
        return `!${this.operand(e.operand)}`;
      case "IfValue":
        return this.ifValue(e.cond, e.then, e.otherwise);
      case "Concat":
        return this.concat(e.parts);
      case "CallFunction":
        return `${funName(e.name)}(${e.args.map((arg) => this.expr(arg)).join(", ")})`;
      case "Let":
        return `((${jsName(e.name)}) => ${this.expr(e.body)})(${this.expr(e.value)})`;
      case "CallBuiltin": {
        const arg = e.args[0];
        return `__mj.${e.name}(${arg ? this.asText(arg) : '""'})`;
      }
    }
  }

  private concat(parts: ConcatPart[]): string {
    if (parts.length === 0) return '""';
    const texts = parts.map((part) => {
      if (part.kind === "Text") return JSON.stringify(part.value);
      const text = this.asText(part.value);
      return part.value.type === "String" && !ATOMS.has(part.value.kind) ? `(${text})` : text;
    });
    return texts.join(" + ");
  }
}

const ATOMS = new Set(["Int", "Double", "Boolean", "Char", "Local", "CallBuiltin", "CallFunction", "Let", "IntMul", "IntDiv", "IntRem", "Concat"]);
