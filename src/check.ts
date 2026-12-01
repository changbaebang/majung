import type { Assign, Expr, Program, Stmt, TypeRef, VarDecl } from "./ast.ts";
import { MajungError } from "./errors.ts";
import type { Span } from "./span.ts";
import { apiLevel, featureLevel, levelDef, type Feature } from "./levels.ts";
import {
  BUILTIN_FUNCTIONS,
  DOUBLE,
  INT,
  isNumber,
  sameType,
  STRING,
  typeNamed,
  typeNameKo,
  BOOLEAN,
  CHAR,
  type Type,
} from "./types.ts";

/** A variable as the checker knows it. */
export type Variable = { name: string; type: Type; mutable: boolean; span: Span };

/** What check found out, for lowering: the type of every expression and the variable behind every name. */
export type CheckResult = {
  level: number;
  types: Map<Expr, Type>;
  variables: Map<Expr | VarDecl | Assign, Variable>;
};

/**
 * Checks that the program uses only what its level opens (level check) and follows
 * Kotlin's typing rules (type check) (D-18).
 */
export function check(program: Program, level: number): CheckResult {
  return new Checker(level).program(program);
}

class Checker {
  private readonly result: CheckResult;
  private readonly scopes: Map<string, Variable>[] = [new Map()];

  constructor(private readonly level: number) {
    this.result = { level, types: new Map(), variables: new Map() };
  }

  private fail(span: Span, code: string, detail: string): never {
    throw new MajungError("check", span, code, detail);
  }

  /** Level check: the feature must be open at this file's level. */
  private need(feature: Feature, span: Span, what: string): void {
    const opens = featureLevel(feature);
    if (opens > this.level) {
      this.fail(span, "M-LEVEL-003", `${what}은(는) 레벨 ${opens}에서 배워요. 이 파일은 레벨 ${this.level}이에요.`);
    }
  }

  program(program: Program): CheckResult {
    for (const stmt of program.body) this.statement(stmt);
    return this.result;
  }

  private lookup(name: string): Variable | undefined {
    for (let i = this.scopes.length - 1; i >= 0; i--) {
      const found = this.scopes[i]!.get(name);
      if (found) return found;
    }
    return undefined;
  }

  private statement(stmt: Stmt): void {
    switch (stmt.kind) {
      case "VarDecl":
        return this.varDecl(stmt);
      case "Assign":
        return this.assign(stmt);
      case "ExprStmt": {
        const type = this.expr(stmt.expr);
        if (stmt.expr.kind !== "Call") {
          this.fail(stmt.span, "M-STMT-001", "계산한 값을 쓰지 않았어요. 변수에 담거나 println으로 출력해 보세요.");
        }
        void type;
        return;
      }
    }
  }

  private varDecl(decl: VarDecl): void {
    this.need(decl.mutable ? "var" : "val", decl.span, decl.mutable ? "var" : "val");
    const scope = this.scopes.at(-1)!;
    const name = decl.name.text;
    if (scope.has(name)) {
      this.fail(decl.name.span, "M-NAME-002", `${name}이라는 이름은 이미 있어요. 다른 이름을 쓰거나, 값을 바꾸려면 ${name} = ...처럼 써요.`);
    }
    if (!decl.type && levelDef(this.level).requireVarTypes) {
      this.fail(
        decl.name.span,
        "M-LEVEL-004",
        `이 레벨에서는 변수에 타입을 적어요. 예: ${decl.mutable ? "var" : "val"} ${name}: Int = 3`,
      );
    }
    const initType = this.expr(decl.init);
    const declared = decl.type ? this.typeRef(decl.type) : initType;
    this.assignable(declared, initType, decl.init.span, name);
    const variable: Variable = { name, type: declared, mutable: decl.mutable, span: decl.name.span };
    scope.set(name, variable);
    this.result.variables.set(decl, variable);
  }

  private assign(stmt: Assign): void {
    if (stmt.op !== "=") this.need("compoundAssign", stmt.span, stmt.op);
    const variable = this.variable(stmt.target.name, stmt.target.span);
    this.result.variables.set(stmt, variable);
    this.result.variables.set(stmt.target, variable);
    this.result.types.set(stmt.target, variable.type);
    if (!variable.mutable) {
      this.fail(
        stmt.target.span,
        "M-VAL-001",
        `${variable.name}은(는) val이라 한 번 정하면 바꿀 수 없어요. 바꾸려면 처음 만들 때 var로 만들어요.`,
      );
    }
    const valueType = this.expr(stmt.value);
    if (stmt.op === "=") {
      this.assignable(variable.type, valueType, stmt.value.span, variable.name);
    } else {
      const op = stmt.op.slice(0, 1) as "+" | "-" | "*" | "/" | "%";
      const result = this.arithmetic(op, variable.type, valueType, stmt.span);
      this.assignable(variable.type, result, stmt.value.span, variable.name);
    }
  }

  private variable(name: string, span: Span): Variable {
    const found = this.lookup(name);
    if (!found) this.fail(span, "M-NAME-001", `${name}이라는 이름을 찾을 수 없어요. 먼저 val이나 var로 만들었는지, 철자가 맞는지 확인해 보세요.`);
    return found;
  }

  private assignable(target: Type, value: Type, span: Span, name: string): void {
    if (!sameType(target, value)) {
      this.fail(span, "M-TYPE-001", `${name}에는 ${typeNameKo(target)}을(를) 담아야 하는데 ${typeNameKo(value)}이(가) 왔어요.`);
    }
  }

  private typeRef(ref: TypeRef): Type {
    if (ref.args.length > 0) this.need("typeArgs", ref.span, "< > 안에 타입을 쓰는 것");
    if (ref.nullable) this.need("nullable", ref.span, "?가 붙은 타입");
    const type = typeNamed(ref.name);
    if (!type || ref.args.length > 0 || ref.nullable) {
      this.fail(ref.span, "M-TYPE-003", `${ref.name}이라는 타입을 찾을 수 없어요. Int, Double, Boolean, Char, String 중에서 골라 보세요.`);
    }
    return type;
  }

  private expr(expr: Expr): Type {
    const type = this.exprType(expr);
    this.result.types.set(expr, type);
    return type;
  }

  private exprType(expr: Expr): Type {
    switch (expr.kind) {
      case "IntLit":
        return INT;
      case "DoubleLit":
        return DOUBLE;
      case "BoolLit":
        return BOOLEAN;
      case "CharLit":
        return CHAR;
      case "Template": {
        const inserts = expr.parts.filter((part) => part.kind === "Insert");
        if (inserts.length > 0) this.need("templates", inserts[0]!.span, "문자열 안의 $");
        for (const part of inserts) {
          if (part.kind === "Insert") this.printable(this.expr(part.expr), part.expr.span);
        }
        return STRING;
      }
      case "Name": {
        const variable = this.variable(expr.name, expr.span);
        this.result.variables.set(expr, variable);
        return variable.type;
      }
      case "Unary": {
        const operand = this.expr(expr.operand);
        if (!isNumber(operand)) this.fail(expr.span, "M-TYPE-002", `${typeNameKo(operand)}에는 -를 붙일 수 없어요.`);
        return operand;
      }
      case "Binary":
        return this.arithmetic(expr.op, this.expr(expr.left), this.expr(expr.right), expr.span);
      case "Call":
        return this.call(expr);
    }
  }

  /** Kotlin's arithmetic: Int with Int stays Int, Double wins, and a String on the left takes anything with +. */
  private arithmetic(op: "+" | "-" | "*" | "/" | "%", left: Type, right: Type, span: Span): Type {
    if (op === "+" && left.kind === "String") {
      this.printable(right, span);
      return STRING;
    }
    if (isNumber(left) && isNumber(right)) {
      return left.kind === "Double" || right.kind === "Double" ? DOUBLE : INT;
    }
    if (op === "+" && right.kind === "String") {
      this.fail(span, "M-TYPE-002", `${typeNameKo(left)} 뒤에 문자열을 바로 더할 수 없어요. 문자열을 앞에 두거나 "\${...}"를 써 보세요.`);
    }
    return this.fail(span, "M-TYPE-002", `${typeNameKo(left)}와(과) ${typeNameKo(right)}은(는) ${op}로 계산할 수 없어요.`);
  }

  private printable(type: Type, span: Span): void {
    if (type.kind === "Unit") this.fail(span, "M-TYPE-004", "값이 없는 것(Unit)은 출력하거나 문자열에 넣을 수 없어요.");
  }

  private call(call: Extract<Expr, { kind: "Call" }>): Type {
    const name = call.callee.name;
    const builtin = Object.hasOwn(BUILTIN_FUNCTIONS, name) ? BUILTIN_FUNCTIONS[name] : undefined;
    if (!builtin) {
      if (this.lookup(name)) this.fail(call.callee.span, "M-CALL-003", `${name}은(는) 변수라서 ( )로 부를 수 없어요.`);
      this.fail(call.callee.span, "M-NAME-001", `${name}이라는 함수를 찾을 수 없어요. 철자가 맞는지 확인해 보세요.`);
    }
    const opens = apiLevel(name)!;
    if (opens > this.level) {
      this.fail(call.callee.span, "M-LEVEL-003", `${name}은(는) 레벨 ${opens}에서 배워요. 이 파일은 레벨 ${this.level}이에요.`);
    }
    if (call.args.length < builtin.minArgs || call.args.length > builtin.maxArgs) {
      const count = builtin.minArgs === builtin.maxArgs ? `${builtin.minArgs}개` : `${builtin.minArgs}~${builtin.maxArgs}개`;
      this.fail(call.span, "M-CALL-001", `${name}에는 값을 ${count} 넣어요. 지금은 ${call.args.length}개예요.`);
    }
    for (const arg of call.args) this.printable(this.expr(arg), arg.span);
    return builtin.returns;
  }
}
