import type { ConcatPart, IrBranch, IrExpr, IrProgram, IrStmt } from "./ir.ts";
import { RUNTIME } from "./runtime.ts";

/** One line of the generated JavaScript and the source line it came from. */
/** A JavaScript line and the source line it came from; `file` when that is a 마중 structure's file. */
export type LineMapEntry = { jsLine: number; sourceLine: number; file?: string };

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

/**
 * IR → JavaScript: `"use strict"`, the runtime, then the program wrapped in a function. With
 * `trace`, every statement first tells the runtime its line and the variables in sight, so a run
 * can be replayed step by step (D-86).
 */
export function generate(program: IrProgram, trace = false): Generated {
  const lines: string[] = ['"use strict";', ...RUNTIME.trimEnd().split("\n"), "(function () {"];
  const lineMap: LineMapEntry[] = [];
  const writer = new Writer(lines, lineMap, trace);
  writer.statements(program.body, "  ");
  if (program.entry) lines.push(`  ${funName(program.entry)}();`);
  if (trace) {
    // The last step: the program has finished, and all it printed is out.
    lines.push("  __mj.end();", `  __mj.trace(null, ${writer.visible()});`);
  }
  lines.push("})();", "__mj.end();", "");
  return { js: lines.join("\n"), lineMap };
}

/**
 * Where a run error points, as the runtime's (line, column) arguments. In a 마중 structure's file the
 * "line" names the file too, so the message reads "마중/Stack.kt 12:5 run ...".
 */
function place(span: IrStmt["span"]): string {
  return span.file ? `${JSON.stringify(`${span.file} ${span.line}`)}, ${span.column}` : `${span.line}, ${span.column}`;
}

/** A variable the step view shows: its Kotlin name and type. */
type Seen = { name: string; type: string };

/** "List<Int>" → "Int"; what a for loop over a value of this type gets. */
function elementOf(type: string): string {
  const open = type.indexOf("<");
  return open < 0 ? "" : type.slice(open + 1, type.lastIndexOf(">"));
}

/** Writes statements as lines. Loops need names of their own; `$` keeps them apart from Kotlin names. */
class Writer {
  private loops = 0;

  constructor(
    private readonly lines: string[],
    private readonly lineMap: LineMapEntry[] | null,
    private readonly trace = false,
    /** With trace: the variables in sight, outermost scope first. */
    private scopes: Seen[][] = [[]],
  ) {}

  /** A writer for code inside an expression (a lambda, a value `if`) that sees what this one sees. */
  private child(lines: string[], extra: Seen[] = []): Writer {
    return new Writer(lines, null, this.trace, [...this.scopes.map((scope) => [...scope]), extra]);
  }

  /** The variables in sight as `[[name, value, type], ...]`; an inner one hides an outer one of the same name. */
  visible(): string {
    const seen = new Map<string, Seen>();
    for (const scope of this.scopes) for (const variable of scope) seen.set(variable.name, variable);
    const entries = [...seen.values()].map(
      ({ name, type }) => `[${JSON.stringify(name)}, ${name === "this" ? "this" : jsName(name)}, ${JSON.stringify(type)}]`,
    );
    return `[${entries.join(", ")}]`;
  }

  /** Statements in a scope of their own, which may start with some variables (a loop's). */
  private block(stmts: IrStmt[], indent: string, extra: Seen[] = []): void {
    this.scopes.push(extra);
    this.statements(stmts, indent);
    this.scopes.pop();
  }

  private line(text: string, sourceLine?: number): void {
    if (sourceLine !== undefined && this.lineMap) {
      const entry: LineMapEntry = { jsLine: this.lines.length + 1, sourceLine };
      if (this.file !== undefined) entry.file = this.file;
      this.lineMap.push(entry);
    }
    this.lines.push(text);
  }

  /** The 마중 structure's file of the statement being written, if any. */
  private file: string | undefined;

  statements(stmts: IrStmt[], indent: string): void {
    for (const stmt of stmts) this.statement(stmt, indent);
  }

  private statement(stmt: IrStmt, indent: string): void {
    const at = stmt.span.line;
    const inner = indent + "  ";
    this.file = stmt.span.file;
    if (this.trace && stmt.kind !== "Function" && stmt.kind !== "Class" && stmt.kind !== "Block") {
      const file = stmt.span.file ? `, ${JSON.stringify(stmt.span.file)}` : "";
      this.line(`${indent}__mj.trace(${at}, ${this.visible()}${file});`);
    }
    switch (stmt.kind) {
      case "Declare":
        this.line(`${indent}${stmt.mutable ? "let" : "const"} ${jsName(stmt.name)} = ${this.expr(stmt.value)};`, at);
        this.scopes.at(-1)!.push({ name: stmt.name, type: stmt.type });
        return;
      case "Assign":
        return this.line(`${indent}${jsName(stmt.name)} = ${this.expr(stmt.value)};`, at);
      case "Eval":
        return this.line(`${indent}${this.expr(stmt.expr)};`, at);
      case "Break":
        return this.line(`${indent}break;`, at);
      case "Continue":
        return this.line(`${indent}continue;`, at);
      case "SetIndex":
        if (stmt.of === "map") return this.line(`${indent}__mj.maps.put(${this.expr(stmt.object)}, ${this.expr(stmt.index)}, ${this.expr(stmt.value)});`, at);
        return this.line(
          `${indent}__mj.set(${this.expr(stmt.object)}, ${this.expr(stmt.index)}, ${this.expr(stmt.value)}, ${place(stmt.span)});`,
          at,
        );
      case "ForEach": {
        if (stmt.of !== "string") {
          // The runtime checks what is gone over is not changed meanwhile, as Kotlin's iterators do.
          const each = stmt.of === "list" ? "each" : "eachOf";
          this.line(`${indent}for (const ${jsName(stmt.name)} of __mj.${each}(${this.expr(stmt.over)}, ${place(stmt.span)})) {`, at);
        } else {
          // A String is gone over one UTF-16 unit at a time, like Kotlin's Char.
          const n = ++this.loops;
          this.line(`${indent}for (let $i${n} = 0, $s${n} = ${this.expr(stmt.over)}; $i${n} < $s${n}.length; $i${n}++) {`, at);
          this.line(`${inner}const ${jsName(stmt.name)} = $s${n}[$i${n}];`);
        }
        this.block(stmt.body, inner, [{ name: stmt.name, type: stmt.of === "string" ? "Char" : elementOf(stmt.over.type) }]);
        return this.line(`${indent}}`);
      }
      case "SetField":
        return this.line(`${indent}${this.operand(stmt.object)}.${stmt.field} = ${this.expr(stmt.value)};`, at);
      case "Class": {
        const name = jsName(stmt.name);
        this.line(`${indent}class ${name}${stmt.parent ? ` extends ${jsName(stmt.parent)}` : ""} {`, at);
        this.line(`${inner}constructor(${stmt.params.map(jsName).join(", ")}) {`);
        // The parent's constructor first, then this class's properties from top to bottom, as Kotlin does.
        if (stmt.parent) this.line(`${inner}  super(${stmt.superArgs.map((arg) => this.expr(arg)).join(", ")});`);
        for (const field of stmt.fields) this.line(`${inner}  this.${field.field} = ${this.expr(field.value)};`, field.span.line);
        this.line(`${inner}}`);
        for (const method of stmt.methods) {
          this.line(`${inner}${method.js}(${method.params.map(jsName).join(", ")}) {`, method.span.line);
          const seen = method.params.map((name, i) => ({ name, type: method.paramTypes[i]! }));
          this.body(method.label, method.span, method.body, inner + "  ", [{ name: "this", type: stmt.name }, ...seen]);
          this.line(`${inner}}`);
        }
        this.line(`${indent}}`);
        if (this.trace) {
          // What the step view needs to show the class's objects: each field's Kotlin name and type.
          // Its <T>s, parent type and structure let the view say Int where a field says T (DESIGN 13절).
          const fields = stmt.fields.map((field) => `[${JSON.stringify(field.field)}, ${JSON.stringify(field.name)}, ${JSON.stringify(field.type)}]`);
          const about = JSON.stringify({ params: stmt.typeParams, parent: stmt.parentType, structure: stmt.structure });
          this.line(`${indent}__mj.fields(${name}, [${fields.join(", ")}], ${about});`);
        }
        return;
      }
      case "Block":
        this.line(`${indent}{`, at);
        this.block(stmt.body, inner);
        return this.line(`${indent}}`);
      case "Return":
        return this.line(`${indent}return${stmt.value ? ` ${this.expr(stmt.value)}` : ""};`, at);
      case "Function": {
        // Counting calls lets a recursion that never stops end as StackOverflowError with a place.
        this.line(`${indent}function ${funName(stmt.name)}(${stmt.params.map(jsName).join(", ")}) {`, at);
        this.body(stmt.name, stmt.span, stmt.body, inner, stmt.params.map((name, i) => ({ name, type: stmt.paramTypes[i]! })));
        return this.line(`${indent}}`);
      }
      case "While":
        this.line(`${indent}while (${this.expr(stmt.cond)}) {`, at);
        this.block(stmt.body, inner);
        return this.line(`${indent}}`);
      case "If": {
        this.line(`${indent}if (${this.expr(stmt.cond)}) {`, at);
        this.block(stmt.then, inner);
        let otherwise = stmt.otherwise;
        // else if stays else if instead of an if inside an else.
        while (otherwise?.length === 1 && otherwise[0]!.kind === "If") {
          const next = otherwise[0]!;
          this.line(`${indent}} else if (${this.expr(next.cond)}) {`, next.span.line);
          this.block(next.then, inner);
          otherwise = next.otherwise;
        }
        if (otherwise) {
          this.line(`${indent}} else {`);
          this.block(otherwise, inner);
        }
        return this.line(`${indent}}`);
      }
      case "ForRange": {
        // The range is worked out once, in the loop's own names, before the body sees the Kotlin name.
        const n = ++this.loops;
        const [i, end, step] = [`$i${n}`, `$end${n}`, `$step${n}`];
        const check = (e: IrExpr) => `__mj.step(${this.expr(e)}, ${place(e.span)})`;
        const init = [`let ${i} = ${this.expr(stmt.start)}`, `${end} = ${this.expr(stmt.end)}`];
        if (stmt.step) init.push(`${step} = ${check(stmt.step)}`);
        const test = { up: "<=", upUntil: "<", down: ">=" }[stmt.direction];
        const move = stmt.direction === "down" ? (stmt.step ? `${i} -= ${step}` : `${i}--`) : stmt.step ? `${i} += ${step}` : `${i}++`;
        this.line(`${indent}for (${init.join(", ")}; ${i} ${test} ${end}; ${move}) {`, at);
        this.line(`${inner}const ${jsName(stmt.name)} = ${i};`);
        this.block(stmt.body, inner, [{ name: stmt.name, type: "Int" }]);
        return this.line(`${indent}}`);
      }
    }
  }

  /** A function or method body, counted so a recursion that never stops ends as StackOverflowError. */
  private body(label: string, span: IrStmt["span"], body: IrStmt[], indent: string, params: Seen[]): void {
    this.line(`${indent}__mj.enter(${JSON.stringify(label)}, ${place(span)});`);
    this.line(`${indent}try {`);
    // A function sees its own parameters and variables, not the script's.
    const outer = this.scopes;
    this.scopes = [params];
    this.statements(body, indent + "  ");
    this.scopes = outer;
    this.line(`${indent}} finally {`);
    this.line(`${indent}  __mj.leave();`);
    this.line(`${indent}}`);
  }

  /** A value `if` with nothing to run in its branches is `?:`; otherwise a function called on the spot. */
  private ifValue(cond: IrExpr, then: IrBranch, otherwise: IrBranch): string {
    if (then.body.length === 0 && otherwise.body.length === 0) {
      return `${this.operand(cond)} ? ${this.operand(then.value)} : ${this.operand(otherwise.value)}`;
    }
    const branch = (b: IrBranch) => {
      const lines: string[] = [];
      this.child(lines).statements(b.body, "");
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
    const at = place(e.span);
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
      case "This":
        return "this";
      case "GetField":
        return `${this.operand(e.object)}.${e.field}`;
      case "CallMethod":
        return `${this.operand(e.receiver)}.${e.method}(${e.args.map((arg) => this.expr(arg)).join(", ")})`;
      case "CallSuper":
        return `super.${e.method}(${e.args.map((arg) => this.expr(arg)).join(", ")})`;
      case "New":
        return `new ${jsName(e.className)}(${e.args.map((arg) => this.expr(arg)).join(", ")})`;
      case "Equals":
        return `__mj.eq(${this.expr(e.left)}, ${this.expr(e.right)})`;
      case "NotEquals":
        return `!__mj.eq(${this.expr(e.left)}, ${this.expr(e.right)})`;
      case "NewList":
        return `__mj.list([${e.items.map((item) => this.expr(item)).join(", ")}])`;
      case "NewSet":
        return `__mj.sets.make([${e.items.map((item) => this.expr(item)).join(", ")}])`;
      case "NewMap":
        return "__mj.maps.make()";
      case "In":
        // Where to look first, then the value: Kotlin's c.contains(x) works them out in that order.
        return `__mj.isIn(${this.expr(e.container)}, ${this.expr(e.element)})`;
      case "MaxOf":
        return `Math.max(${this.expr(e.left)}, ${this.expr(e.right)})`;
      case "MinOf":
        return `Math.min(${this.expr(e.left)}, ${this.expr(e.right)})`;
      case "GetIndex":
        if (e.of === "map") return `__mj.maps.get(${this.expr(e.object)}, ${this.expr(e.index)})`;
        return `__mj.${e.of === "list" ? "get" : "charAt"}(${this.expr(e.object)}, ${this.expr(e.index)}, ${at})`;
      case "Null":
        return "null";
      case "NotNull":
        return `__mj.nn(${this.expr(e.value)}, ${at}${e.from === "Heap" ? ', "Heap"' : ""})`;
      case "Std":
        return `__mj.std.${e.name}(${[...e.args.map((arg) => this.expr(arg)), at].join(", ")})`;
      case "Lambda": {
        // Statements and the value, on one line inside an arrow function.
        const lines: string[] = [];
        this.child(lines, e.params.map((name, i) => ({ name, type: e.paramTypes[i]! }))).statements(e.body, "");
        const result = e.result ? [`return ${this.expr(e.result)};`] : [];
        return `(${e.params.map(jsName).join(", ")}) => { ${[...lines, ...result].join(" ")} }`;
      }
      case "Method": {
        const receiver = this.expr(e.receiver);
        if (e.name === "size" && e.of === "list") return `${this.operand(e.receiver)}.a.length`;
        if (e.name === "size") return `__mj.size(${receiver})`;
        if (e.name === "length") return `${this.operand(e.receiver)}.length`;
        const args = [receiver, ...e.args.map((arg) => this.expr(arg)), at];
        const space = { list: "list", string: "text", set: "sets", map: "maps", coll: "coll", pq: "pq" }[e.of];
        return `__mj.${space}.${e.name}(${args.join(", ")})`;
      }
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

const ATOMS = new Set([
  "Int", "Double", "Boolean", "Char", "Local", "CallBuiltin", "CallFunction", "Let", "IntMul", "IntDiv", "IntRem", "Concat",
  "Equals", "NewList", "NewSet", "NewMap", "In", "Null", "NotNull", "Std", "MaxOf", "MinOf", "GetIndex", "Method", "This", "GetField", "CallMethod", "CallSuper", "New",
]);
