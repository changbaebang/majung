import type { Assign, Block, Call, Expr, For, FunDecl, If, Program, Range, Stmt, TypeRef, VarDecl, When } from "./ast.ts";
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
  UNIT,
  type Type,
} from "./types.ts";

/** A variable as the checker knows it. */
export type Variable = { name: string; type: Type; mutable: boolean; span: Span; loop?: true; param?: true };

/** A function the program declares. */
export type FunInfo = { name: string; params: { name: string; type: Type }[]; returns: Type; span: Span };

/** What check found out, for lowering: the type of every expression and the variable behind every name. */
export type CheckResult = {
  level: number;
  types: Map<Expr, Type>;
  variables: Map<Expr | VarDecl | Assign | For, Variable>;
  /** The function a call calls; a call that is not here calls the standard library. */
  calls: Map<Call, FunInfo>;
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
  /** Loops around the statement being checked, counted from the nearest value `if`. */
  private loops = 0;
  /** Inside a branch of an `if` or `when` that gives a value, where a jump cannot leave the branch. */
  private inValueIf = false;
  private readonly functions = new Map<string, FunInfo>();
  /** Functions declared further down, so a call before its declaration gets a helpful error. */
  private readonly declaredLater = new Set<string>();
  /** The function whose body is being checked, and the program's own variables it cannot see. */
  private current: { fun: FunInfo; outside: Map<string, Variable>[] } | null = null;

  constructor(private readonly level: number) {
    this.result = { level, types: new Map(), variables: new Map(), calls: new Map() };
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
    for (const stmt of program.body) if (stmt.kind === "FunDecl") this.declaredLater.add(stmt.name.text);
    for (const stmt of program.body) this.statement(stmt);
    return this.result;
  }

  private lookup(name: string): Variable | undefined {
    return this.find(this.scopes, name);
  }

  private find(scopes: Map<string, Variable>[], name: string): Variable | undefined {
    for (let i = scopes.length - 1; i >= 0; i--) {
      const found = scopes[i]!.get(name);
      if (found) return found;
    }
    return undefined;
  }

  private inScope<T>(run: () => T): T {
    this.scopes.push(new Map());
    try {
      return run();
    } finally {
      this.scopes.pop();
    }
  }

  private statement(stmt: Stmt): void {
    switch (stmt.kind) {
      case "VarDecl":
        return this.varDecl(stmt);
      case "Assign":
        return this.assign(stmt);
      case "FunDecl":
        return this.funDecl(stmt);
      case "Return":
        return this.returnStmt(stmt);
      case "ExprStmt":
        if (stmt.expr.kind === "If") return this.ifStatement(stmt.expr);
        if (stmt.expr.kind === "When") return this.whenStatement(stmt.expr);
        this.expr(stmt.expr);
        if (stmt.expr.kind !== "Call") {
          this.fail(stmt.span, "M-STMT-001", "계산한 값을 쓰지 않았어요. 변수에 담거나 println으로 출력해 보세요.");
        }
        return;
      case "While":
        this.need("while", stmt.span, "while");
        this.condition(stmt.cond);
        return this.loopBody(stmt.body);
      case "For":
        return this.forStmt(stmt);
      case "Break":
      case "Continue": {
        const word = stmt.kind === "Break" ? "break" : "continue";
        this.need(stmt.kind === "Break" ? "break" : "continue", stmt.span, word);
        if (this.loops === 0) {
          if (this.inValueIf) {
            this.fail(stmt.span, "M-STMT-002", `값을 내는 if나 when 안에서는 ${word}를 쓸 수 없어요. 문장으로 바꿔 보세요.`);
          }
          this.fail(stmt.span, "M-STMT-003", `${word}는 반복문(while, for) 안에서만 써요.`);
        }
        return;
      }
    }
  }

  /** Statements in their own scope. */
  private block(block: Block): void {
    this.inScope(() => {
      for (const stmt of block.body) this.statement(stmt);
    });
  }

  private loopBody(body: Block): void {
    this.loops++;
    try {
      this.block(body);
    } finally {
      this.loops--;
    }
  }

  private condition(cond: Expr): void {
    const type = this.expr(cond);
    if (type.kind !== "Boolean") {
      this.fail(cond.span, "M-TYPE-005", `조건에는 Boolean(참/거짓)이 와야 하는데 ${typeNameKo(type)}이(가) 왔어요.`);
    }
  }

  private ifStatement(node: If): void {
    this.need("if", node.span, "if");
    this.condition(node.cond);
    this.block(node.then);
    if (node.otherwise) this.block(node.otherwise);
    this.result.types.set(node, UNIT);
  }

  /** An `if` that gives a value: it needs `else`, and both branches must give the same type. */
  private ifValue(node: If): Type {
    this.need("if", node.span, "if");
    this.condition(node.cond);
    if (!node.otherwise) {
      this.fail(node.span, "M-TYPE-008", "값으로 쓰는 if에는 else가 꼭 있어야 해요.");
    }
    return this.branchValues("if", [node.then, node.otherwise]);
  }

  /** The branches of a value `if` or `when` must each end in a value, all of the same type. */
  private branchValues(what: "if" | "when", blocks: Block[]): Type {
    const outer = { loops: this.loops, inValueIf: this.inValueIf };
    this.loops = 0;
    this.inValueIf = true;
    try {
      const values = blocks.map((block) => this.branchValue(block));
      const first = values[0]!;
      for (const other of values.slice(1)) {
        if (!sameType(first.type, other.type)) {
          const which = what === "if" ? "if의 두 갈래가" : "when의 갈래들이";
          this.fail(
            other.span,
            "M-TYPE-009",
            `${which} 내는 값의 타입이 같아야 해요. 지금은 ${typeNameKo(first.type)}와(과) ${typeNameKo(other.type)}예요.`,
          );
        }
      }
      return first.type;
    } finally {
      this.loops = outer.loops;
      this.inValueIf = outer.inValueIf;
    }
  }

  /** Conditions of a `when`, and that `else` comes once and last. */
  private whenConditions(node: When): void {
    this.need("when", node.span, "when");
    const subject = node.subject ? this.expr(node.subject) : null;
    if (subject?.kind === "Unit") this.fail(node.subject!.span, "M-TYPE-004", "값이 없는 것(Unit)으로는 when을 쓸 수 없어요.");
    node.entries.forEach((entry, index) => {
      if (entry.isElse && index !== node.entries.length - 1) {
        this.fail(entry.span, "M-WHEN-001", "else는 when의 맨 마지막에 한 번만 써요.");
      }
      for (const cond of entry.conditions) {
        if (!subject) {
          this.condition(cond);
          continue;
        }
        const type = this.expr(cond);
        if (!sameType(subject, type)) {
          this.fail(cond.span, "M-TYPE-013", `when의 대상은 ${typeNameKo(subject)}인데 이 조건은 ${typeNameKo(type)}이에요. 같은 타입끼리 비교해요.`);
        }
      }
    });
  }

  private whenStatement(node: When): void {
    this.whenConditions(node);
    for (const entry of node.entries) this.block(entry.body);
    this.result.types.set(node, UNIT);
  }

  private whenValue(node: When): Type {
    this.whenConditions(node);
    if (!node.entries.at(-1)?.isElse) {
      this.fail(node.span, "M-WHEN-002", "값으로 쓰는 when에는 else가 꼭 있어야 해요.");
    }
    return this.branchValues("when", node.entries.map((entry) => entry.body));
  }

  private funDecl(decl: FunDecl): void {
    this.need("fun", decl.span, "fun");
    const name = decl.name.text;
    if (this.current || this.scopes.length > 1) {
      this.fail(decl.name.span, "M-FUN-002", "함수는 파일 맨 바깥에서만 만들어요.");
    }
    if (this.functions.has(name) || Object.hasOwn(BUILTIN_FUNCTIONS, name)) {
      this.fail(decl.name.span, "M-NAME-002", `${name}이라는 함수는 이미 있어요. 다른 이름을 써 주세요.`);
    }
    const params: FunInfo["params"] = [];
    const scope = new Map<string, Variable>();
    for (const param of decl.params) {
      const type = this.typeRef(param.type);
      if (scope.has(param.name.text)) {
        this.fail(param.name.span, "M-NAME-002", `매개변수 ${param.name.text}이(가) 두 번 있어요. 다른 이름을 써 주세요.`);
      }
      scope.set(param.name.text, { name: param.name.text, type, mutable: false, span: param.name.span, param: true });
      params.push({ name: param.name.text, type });
    }
    const returns = decl.returns ? this.returnType(decl.returns) : UNIT;
    const fun: FunInfo = { name, params, returns, span: decl.name.span };
    // Declared before its body, so it can call itself.
    this.functions.set(name, fun);
    this.declaredLater.delete(name);

    const saved = { scopes: [...this.scopes], loops: this.loops, inValueIf: this.inValueIf, current: this.current };
    this.current = { fun, outside: saved.scopes };
    this.scopes.length = 0;
    this.scopes.push(scope);
    this.loops = 0;
    this.inValueIf = false;
    try {
      this.block(decl.body);
    } finally {
      this.scopes.length = 0;
      this.scopes.push(...saved.scopes);
      this.loops = saved.loops;
      this.inValueIf = saved.inValueIf;
      this.current = saved.current;
    }
    if (returns.kind !== "Unit" && !alwaysReturns(decl.body.body)) {
      this.fail(decl.name.span, "M-FUN-001", `${name}은(는) ${typeNameKo(returns)}을(를) 돌려주는 함수라, 끝나기 전에 꼭 return해야 해요.`);
    }
  }

  private returnType(ref: TypeRef): Type {
    if (ref.name === "Unit" && ref.args.length === 0 && !ref.nullable) return UNIT;
    return this.typeRef(ref);
  }

  private returnStmt(stmt: Extract<Stmt, { kind: "Return" }>): void {
    this.need("fun", stmt.span, "return");
    if (!this.current) this.fail(stmt.span, "M-STMT-004", "return은 함수 안에서만 써요.");
    if (this.inValueIf) {
      this.fail(stmt.span, "M-STMT-002", "값을 내는 if나 when 안에서는 return을 쓸 수 없어요. 문장으로 바꿔 보세요.");
    }
    const { returns } = this.current.fun;
    if (!stmt.value) {
      if (returns.kind !== "Unit") {
        this.fail(stmt.span, "M-FUN-004", `이 함수는 ${typeNameKo(returns)}을(를) 돌려줘야 해요. return 뒤에 값을 써 주세요.`);
      }
      return;
    }
    if (returns.kind === "Unit") {
      this.fail(stmt.value.span, "M-FUN-003", "값을 돌려주지 않는 함수예요. return 뒤에 값을 쓰지 않아요. 값을 돌려주려면 fun f(): Int처럼 타입을 적어요.");
    }
    const type = this.expr(stmt.value);
    if (!sameType(returns, type)) {
      this.fail(stmt.value.span, "M-TYPE-011", `이 함수는 ${typeNameKo(returns)}을(를) 돌려줘야 하는데 ${typeNameKo(type)}이(가) 왔어요.`);
    }
  }

  /** A branch of a value `if`: its last line is the value. */
  private branchValue(block: Block): { type: Type; span: Span } {
    return this.inScope(() => {
      const last = block.body.at(-1);
      for (const stmt of block.body.slice(0, -1)) this.statement(stmt);
      if (!last || last.kind !== "ExprStmt") {
        this.fail((last ?? block).span, "M-TYPE-007", "값으로 쓰는 if는 갈래마다 마지막 줄에 값이 있어야 해요.");
      }
      const type = this.expr(last.expr);
      if (type.kind === "Unit") this.fail(last.span, "M-TYPE-007", "값으로 쓰는 if는 갈래마다 마지막 줄에 값이 있어야 해요.");
      return { type, span: last.span };
    });
  }

  private forStmt(stmt: For): void {
    this.need("for", stmt.span, "for");
    if (stmt.range.kind !== "Range") {
      this.need("forCollection", stmt.range.span, "목록이나 문자열을 for로 도는 것");
      this.fail(stmt.range.span, "M-TYPE-006", "for는 아직 범위(1..10 같은 것)만 돌 수 있어요.");
    }
    this.range(stmt.range);
    this.inScope(() => {
      const variable: Variable = { name: stmt.variable.text, type: INT, mutable: false, span: stmt.variable.span, loop: true };
      this.scopes.at(-1)!.set(variable.name, variable);
      this.result.variables.set(stmt, variable);
      this.loopBody(stmt.body);
    });
  }

  private range(range: Range): void {
    this.need("range", range.span, range.op === ".." ? ".." : range.op);
    for (const part of [range.start, range.end, range.step]) {
      if (!part) continue;
      const type = this.expr(part);
      if (type.kind !== "Int") {
        this.fail(part.span, "M-TYPE-010", `범위에는 Int(정수)만 써요. 지금은 ${typeNameKo(type)}이에요.`);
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
    if (variable.loop) {
      this.fail(stmt.target.span, "M-VAL-002", `${variable.name}은(는) for의 반복 변수라 바꿀 수 없어요. 다른 변수를 var로 만들어 써 보세요.`);
    }
    if (variable.param) {
      this.fail(stmt.target.span, "M-VAL-003", `${variable.name}은(는) 매개변수라 바꿀 수 없어요. var로 새 변수를 만들어 써 보세요.`);
    }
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
    if (!found && this.current && this.find(this.current.outside, name)) {
      this.fail(span, "M-NAME-003", `함수 안에서는 함수 밖의 변수 ${name}을(를) 쓸 수 없어요. 매개변수로 넘겨 주세요.`);
    }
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

  /** An expression whose value is used. */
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
        if (expr.op === "!") {
          this.need("logic", expr.span, "!");
          if (operand.kind !== "Boolean") this.fail(expr.span, "M-TYPE-002", `${typeNameKo(operand)}에는 !를 붙일 수 없어요. !는 Boolean(참/거짓)에만 써요.`);
          return BOOLEAN;
        }
        if (!isNumber(operand)) this.fail(expr.span, "M-TYPE-002", `${typeNameKo(operand)}에는 -를 붙일 수 없어요.`);
        return operand;
      }
      case "Binary": {
        const left = this.expr(expr.left);
        const right = this.expr(expr.right);
        switch (expr.op) {
          case "&&":
          case "||":
            return this.logic(expr.op, left, right, expr.span);
          case "==":
          case "!=":
          case "<":
          case "<=":
          case ">":
          case ">=":
            return this.compare(expr.op, left, right, expr.span);
          default:
            return this.arithmetic(expr.op, left, right, expr.span);
        }
      }
      case "Call":
        return this.call(expr);
      case "If":
        return this.ifValue(expr);
      case "When":
        return this.whenValue(expr);
      case "Range":
        this.need("range", expr.span, expr.op);
        return this.fail(expr.span, "M-TYPE-006", "범위는 for (i in 1..10)처럼 for 안에서만 써요.");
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

  /**
   * `==` needs two values of the same type. `<` and the like compare numbers (Int with Double too),
   * Chars with Chars and Strings with Strings.
   */
  private compare(op: "==" | "!=" | "<" | "<=" | ">" | ">=", left: Type, right: Type, span: Span): Type {
    this.need("comparison", span, op);
    const ordered =
      (isNumber(left) && isNumber(right)) ||
      (left.kind === "Char" && right.kind === "Char") ||
      (left.kind === "String" && right.kind === "String");
    const ok = op === "==" || op === "!=" ? sameType(left, right) && left.kind !== "Unit" : ordered;
    if (!ok) {
      this.fail(span, "M-TYPE-002", `${typeNameKo(left)}와(과) ${typeNameKo(right)}은(는) ${op}로 비교할 수 없어요.`);
    }
    return BOOLEAN;
  }

  private logic(op: "&&" | "||", left: Type, right: Type, span: Span): Type {
    this.need("logic", span, op);
    if (left.kind !== "Boolean" || right.kind !== "Boolean") {
      this.fail(span, "M-TYPE-002", `${op}는 Boolean(참/거짓)끼리만 써요. 지금은 ${typeNameKo(left)}와(과) ${typeNameKo(right)}이에요.`);
    }
    return BOOLEAN;
  }

  private printable(type: Type, span: Span): void {
    if (type.kind === "Unit") this.fail(span, "M-TYPE-004", "값이 없는 것(Unit)은 출력하거나 문자열에 넣을 수 없어요.");
  }

  private call(call: Call): Type {
    const name = call.callee.name;
    const fun = this.functions.get(name);
    if (fun) return this.callFunction(call, fun);
    const builtin = Object.hasOwn(BUILTIN_FUNCTIONS, name) ? BUILTIN_FUNCTIONS[name] : undefined;
    if (!builtin) {
      if (this.declaredLater.has(name)) {
        this.fail(call.callee.span, "M-NAME-004", `${name} 함수는 아래쪽에서 만들어요. 쓰기 전에, 위쪽에서 먼저 만들어 주세요.`);
      }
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

  private callFunction(call: Call, fun: FunInfo): Type {
    this.result.calls.set(call, fun);
    if (call.args.length !== fun.params.length) {
      this.fail(call.span, "M-CALL-001", `${fun.name}에는 값을 ${fun.params.length}개 넣어요. 지금은 ${call.args.length}개예요.`);
    }
    call.args.forEach((arg, index) => {
      const param = fun.params[index]!;
      const type = this.expr(arg);
      if (!sameType(param.type, type)) {
        this.fail(arg.span, "M-TYPE-012", `${fun.name}의 ${param.name}에는 ${typeNameKo(param.type)}을(를) 넣어야 하는데 ${typeNameKo(type)}이(가) 왔어요.`);
      }
    });
    return fun.returns;
  }
}

/** Whether running these statements always ends in a return, as Kotlin needs for a function with a return type. */
function alwaysReturns(stmts: Stmt[]): boolean {
  return stmts.some((stmt) => {
    if (stmt.kind === "Return") return true;
    if (stmt.kind !== "ExprStmt") return false;
    const expr = stmt.expr;
    if (expr.kind === "If") return expr.otherwise !== null && alwaysReturns(expr.then.body) && alwaysReturns(expr.otherwise.body);
    if (expr.kind === "When") {
      return expr.entries.at(-1)?.isElse === true && expr.entries.every((entry) => alwaysReturns(entry.body.body));
    }
    return false;
  });
}
