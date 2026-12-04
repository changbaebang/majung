import { lex, Positions, type Token, type TokenKind } from "./lexer.ts";
import type { AssignOp, BinaryOp, Block, ClassDecl, CtorParam, Expr, FunDecl, Ident, Member, Modifiers, Name, Param, Program, Stmt, SuperCall, Template, TemplatePart, TypeRef, VarDecl, WhenEntry } from "./ast.ts";
import { MajungError } from "./errors.ts";
import { inStructure, join, formatTree, type Span } from "./span.ts";
import { featureLevel, IMPLEMENTED_LEVEL, TOKEN_FEATURES } from "./levels.ts";

const ASSIGN_OPS = new Set<string>(["=", "+=", "-=", "*=", "/=", "%="]);
/** Kotlin's modifiers are ordinary names except in front of a declaration. */
const MODIFIERS = new Set(["private", "protected", "open", "override", "abstract"]);
const DECLARATIONS = new Set<string>(["fun", "class", "interface", "val", "var"]);
const NO_MODIFIERS: Modifiers = { visibility: null, open: false, override: false, abstract: false, span: null };

const describe = (token: Token): string => {
  if (token.kind === "EOF") return "파일 끝";
  if (token.kind === "NEWLINE") return "줄 끝";
  return `"${token.text}"`;
};

/** Token[] → AST by recursive descent. `source` is needed to parse the expressions inside strings. */
export function parse(tokens: Token[], source: string, positions = new Positions(source)): Program {
  return new Parser(tokens, source, positions).program();
}

class Parser {
  private pos = 0;

  constructor(
    private readonly tokens: Token[],
    private readonly source: string,
    private readonly positions: Positions,
  ) {}

  private peek(ahead = 0): Token {
    return this.tokens[Math.min(this.pos + ahead, this.tokens.length - 1)]!;
  }
  private at(kind: TokenKind): boolean {
    return this.peek().kind === kind;
  }
  private next(): Token {
    const token = this.peek();
    if (token.kind !== "EOF") this.pos++;
    return token;
  }
  private skipNewlines(): void {
    while (this.at("NEWLINE")) this.next();
  }

  /** Fails at `token`. A token that belongs to a later level says which level opens it. */
  private unexpected(expected: string, token = this.peek()): never {
    const feature = TOKEN_FEATURES[token.kind];
    if (feature) {
      const level = featureLevel(feature);
      const detail =
        level > IMPLEMENTED_LEVEL
          ? `${describe(token)}은(는) 레벨 ${level}에서 배워요. 아직 마중이 지원하지 않아요.`
          : `${expected}이(가) 와야 하는데 ${describe(token)}이(가) 있어요.`;
      throw new MajungError("parse", token.span, level > IMPLEMENTED_LEVEL ? "M-PARSE-002" : "M-PARSE-001", detail);
    }
    if (token.kind === "++" || token.kind === "--") {
      throw new MajungError("parse", token.span, "M-PARSE-003", `${token.kind}는 쓰지 않아요. x += 1처럼 써 주세요.`);
    }
    if (token.kind === "!!") {
      throw new MajungError("parse", token.span, "M-PARSE-004", "!!는 마중에서 쓰지 않아요.");
    }
    throw new MajungError("parse", token.span, "M-PARSE-001", `${expected}이(가) 와야 하는데 ${describe(token)}이(가) 있어요.`);
  }

  private expect(kind: TokenKind, expected: string): Token {
    if (!this.at(kind)) this.unexpected(expected);
    return this.next();
  }

  program(): Program {
    const body: Stmt[] = [];
    this.skipNewlines();
    // Imports come first, before anything else in the file (as in Kotlin).
    while (this.at("import")) {
      body.push(this.importStmt());
      this.endOfStatement();
    }
    while (!this.at("EOF")) {
      if (this.at("import")) {
        throw new MajungError("parse", this.peek().span, "M-PARSE-012", "import는 파일 맨 위에 써요.");
      }
      body.push(this.statement());
      this.endOfStatement();
    }
    const first = this.tokens[0]!.span;
    return { kind: "Program", body, span: join(first, this.peek().span) };
  }

  private importStmt(): Stmt {
    const keyword = this.next();
    const path: Ident[] = [];
    for (;;) {
      const token = this.expect("IDENT", "가져올 이름");
      path.push({ kind: "Ident", text: token.text, span: token.span });
      if (!this.at(".")) break;
      this.next();
    }
    return { kind: "Import", path, span: join(keyword.span, path.at(-1)!.span) };
  }

  /** A statement ends at a newline, or right before the } that closes its block. */
  private endOfStatement(): void {
    if (this.at("EOF") || this.at("}")) return;
    this.expect("NEWLINE", "줄 끝");
    this.skipNewlines();
  }

  /** Whether the modifiers here are followed by a declaration (otherwise `open` is just a name). */
  private modifiersAhead(): boolean {
    let ahead = 0;
    while (this.peek(ahead).kind === "IDENT" && MODIFIERS.has(this.peek(ahead).text)) ahead++;
    return ahead > 0 && DECLARATIONS.has(this.peek(ahead).kind);
  }

  private modifiers(): Modifiers {
    if (!this.modifiersAhead()) return NO_MODIFIERS;
    const mods: Modifiers = { ...NO_MODIFIERS };
    const seen = new Set<string>();
    while (this.at("IDENT") && MODIFIERS.has(this.peek().text)) {
      const token = this.next();
      if (seen.has(token.text)) {
        throw new MajungError("parse", token.span, "M-PARSE-011", `${token.text}을(를) 두 번 썼어요.`);
      }
      seen.add(token.text);
      if (token.text === "private" || token.text === "protected") {
        if (mods.visibility) throw new MajungError("parse", token.span, "M-PARSE-011", "private과 protected는 함께 쓰지 않아요.");
        mods.visibility = token.text;
      } else if (token.text === "open") mods.open = true;
      else if (token.text === "override") mods.override = true;
      else mods.abstract = true;
      mods.span = mods.span ? join(mods.span, token.span) : token.span;
    }
    return mods;
  }

  private statement(): Stmt {
    const mods = this.modifiers();
    const token = this.peek();
    if (mods !== NO_MODIFIERS) {
      if (token.kind === "class" || token.kind === "interface") return this.classDecl(mods);
      if (token.kind === "fun") return this.funDecl(mods);
      return this.varDecl(mods);
    }
    switch (token.kind) {
      case "class":
      case "interface":
        return this.classDecl(NO_MODIFIERS);
      case "val":
      case "var":
        return this.varDecl(NO_MODIFIERS);
      case "while":
        return this.whileStmt();
      case "for":
        return this.forStmt();
      case "break":
      case "continue":
        this.next();
        return { kind: token.kind === "break" ? "Break" : "Continue", span: token.span };
      case "fun":
        return this.funDecl(NO_MODIFIERS);
      case "return": {
        this.next();
        const ends = ["NEWLINE", "}", "EOF"].includes(this.peek().kind);
        const value = ends ? null : this.expr();
        return { kind: "Return", value, span: value ? join(token.span, value.span) : token.span };
      }
    }
    const expr = this.expr();
    if (ASSIGN_OPS.has(this.peek().kind)) {
      if (expr.kind !== "Name" && expr.kind !== "Index" && expr.kind !== "Member") {
        throw new MajungError("parse", this.peek().span, "M-PARSE-009", "= 왼쪽에는 변수 이름, 목록[칸], 객체.프로퍼티가 와야 해요.");
      }
      const op = this.next().kind as AssignOp;
      this.skipNewlines();
      const value = this.expr();
      return { kind: "Assign", target: expr, op, value, span: join(expr.span, value.span) };
    }
    return { kind: "ExprStmt", expr, span: expr.span };
  }

  /** `{ ... }`, or one statement on its own (`if (x) break`). */
  private body(): Block {
    this.skipNewlines();
    if (this.at("{")) {
      const open = this.next();
      this.skipNewlines();
      const body: Stmt[] = [];
      while (!this.at("}")) {
        if (this.at("EOF")) this.unclosed(open);
        body.push(this.statement());
        this.endOfStatement();
      }
      const close = this.next();
      return { kind: "Block", body, braces: true, span: join(open.span, close.span) };
    }
    const stmt = this.statement();
    if (stmt.kind === "VarDecl") {
      throw new MajungError("parse", stmt.span, "M-PARSE-005", "여기에서 변수를 만들려면 { }로 감싸 주세요.");
    }
    return { kind: "Block", body: [stmt], braces: false, span: stmt.span };
  }

  private condition(): Expr {
    this.expect("(", "(");
    const cond = this.expr();
    // `if (x = 1)`: a value goes in with =, a question asks with ==.
    if (this.at("=")) {
      throw new MajungError(
        "parse",
        this.peek().span,
        "M-PARSE-013",
        "조건에서 같은지 물을 때는 ==를 써요. =는 변수에 값을 넣을 때 써요.",
        "only expressions are allowed in this context.",
      );
    }
    this.expect(")", ") ");
    return cond;
  }

  /** The file ended inside `{ ... }`: points at the `{` that is still open. */
  private unclosed(open: Token): never {
    throw new MajungError(
      "parse",
      open.span,
      "M-PARSE-014",
      `${open.span.line}번째 줄에서 연 {가 닫히지 않았어요. 짝이 되는 }를 써 주세요.`,
      "expecting '}'",
    );
  }

  private whileStmt(): Stmt {
    const keyword = this.next();
    const cond = this.condition();
    const body = this.body();
    return { kind: "While", cond, body, span: join(keyword.span, body.span) };
  }

  private forStmt(): Stmt {
    const keyword = this.next();
    this.expect("(", "(");
    const nameToken = this.expect("IDENT", "반복 변수 이름");
    this.expect("in", "in");
    const range = this.expr();
    this.expect(")", ") ");
    const body = this.body();
    const variable: Ident = { kind: "Ident", text: nameToken.text, span: nameToken.span };
    return { kind: "For", variable, range, body, span: join(keyword.span, body.span) };
  }

  /** `<T, U>` after `class Name` or `fun`. */
  private typeParams(): Ident[] {
    if (!this.at("<")) return [];
    this.next();
    const params: Ident[] = [];
    for (;;) {
      const token = this.expect("IDENT", "타입 매개변수 이름(T 같은 것)");
      params.push({ kind: "Ident", text: token.text, span: token.span });
      if (this.at(">")) break;
      this.expect(",", ", 나 >");
    }
    this.next();
    return params;
  }

  private funDecl(modifiers: Modifiers): FunDecl {
    const keyword = this.next();
    const typeParams = this.typeParams();
    const nameToken = this.expect("IDENT", "함수 이름");
    this.expect("(", "(");
    const params: Param[] = [];
    while (!this.at(")")) {
      const paramToken = this.expect("IDENT", "매개변수 이름");
      this.expect(":", ": 과 매개변수 타입");
      const type = this.typeRef();
      const name: Ident = { kind: "Ident", text: paramToken.text, span: paramToken.span };
      params.push({ kind: "Param", name, type, span: join(paramToken.span, type.span) });
      if (!this.at(")")) this.expect(",", ", 나 )");
    }
    this.next();
    let returns: TypeRef | null = null;
    if (this.at(":")) {
      this.next();
      returns = this.typeRef();
    }
    if (this.at("=")) {
      throw new MajungError("parse", this.peek().span, "M-PARSE-007", "fun f() = ... 모양은 쓰지 않아요. { return ... }처럼 써 주세요.");
    }
    const name: Ident = { kind: "Ident", text: nameToken.text, span: nameToken.span };
    // An abstract method or a method of an interface ends without a body.
    if (this.at("NEWLINE") || this.at("}") || this.at("EOF")) {
      const end = returns?.span ?? this.tokens[this.pos - 1]!.span;
      return { kind: "FunDecl", modifiers, typeParams, name, params, returns, body: null, span: join(modifiers.span ?? keyword.span, end) };
    }
    if (!this.at("{")) this.unexpected("{");
    const body = this.body();
    return { kind: "FunDecl", modifiers, typeParams, name, params, returns, body, span: join(modifiers.span ?? keyword.span, body.span) };
  }

  private classDecl(modifiers: Modifiers): ClassDecl {
    const keyword = this.next();
    const isInterface = keyword.kind === "interface";
    const nameToken = this.expect("IDENT", isInterface ? "인터페이스 이름" : "클래스 이름");
    const name: Ident = { kind: "Ident", text: nameToken.text, span: nameToken.span };
    const typeParams = this.typeParams();
    let last: Span = this.tokens[this.pos - 1]!.span;
    const params: CtorParam[] = [];
    if (!isInterface && this.at("(")) {
      this.next();
      while (!this.at(")")) {
        const first = this.peek();
        let mods = NO_MODIFIERS;
        if (this.at("IDENT") && (this.peek().text === "private" || this.peek().text === "protected") && this.peek(1).kind !== ":") {
          const token = this.next();
          mods = { ...NO_MODIFIERS, visibility: token.text as "private" | "protected", span: token.span };
        }
        let property: CtorParam["property"] = null;
        if (this.at("val") || this.at("var")) property = this.next().kind as "val" | "var";
        const paramToken = this.expect("IDENT", "생성자 매개변수 이름");
        this.expect(":", ": 과 매개변수 타입");
        const type = this.typeRef();
        const paramName: Ident = { kind: "Ident", text: paramToken.text, span: paramToken.span };
        const param: CtorParam = { kind: "CtorParam", modifiers: mods, property, name: paramName, type, span: join(first.span, type.span) };
        if (this.at("=")) {
          // Only the 마중 structures' own sources give a default (Heap's order, D-118).
          const equals = this.next();
          if (!inStructure(equals.span.file)) {
            throw new MajungError("parse", equals.span, "M-PARSE-015", "매개변수의 기본값(= ...)은 쓰지 않아요. 만들 때 값을 모두 넣어 주세요.");
          }
          param.fallback = this.expr();
          param.span = join(param.span, param.fallback.span);
        }
        params.push(param);
        if (!this.at(")")) this.expect(",", ", 나 )");
      }
      last = this.next().span;
    }
    const supers: SuperCall[] = [];
    if (this.at(":")) {
      this.next();
      for (;;) {
        const superToken = this.expect("IDENT", isInterface ? "인터페이스 이름" : "부모 클래스나 인터페이스 이름");
        const superName: Ident = { kind: "Ident", text: superToken.text, span: superToken.span };
        let typeArgs: TypeRef[] = [];
        last = superToken.span;
        if (this.at("<")) {
          this.next();
          typeArgs = [this.typeRef()];
          while (this.at(",")) {
            this.next();
            typeArgs.push(this.typeRef());
          }
          last = this.expect(">", ">").span;
        }
        let args: Expr[] | null = null;
        if (this.at("(")) {
          this.next();
          args = [];
          while (!this.at(")")) {
            args.push(this.expr());
            if (!this.at(")")) this.expect(",", ", 나 )");
          }
          last = this.next().span;
        }
        supers.push({ kind: "SuperCall", name: superName, typeArgs, args, span: join(superToken.span, last) });
        if (!this.at(",")) break;
        this.next();
      }
    }
    const members: (VarDecl | FunDecl)[] = [];
    if (this.at("{")) {
      const open = this.next();
      this.skipNewlines();
      while (!this.at("}")) {
        if (this.at("EOF")) this.unclosed(open);
        const mods = this.modifiers();
        if (this.at("fun")) members.push(this.funDecl(mods));
        else if (this.at("val") || this.at("var")) members.push(this.varDecl(mods));
        else this.unexpected("프로퍼티(val, var)나 메서드(fun)");
        this.endOfStatement();
      }
      last = this.next().span;
    }
    return {
      kind: "ClassDecl",
      isInterface,
      modifiers,
      name,
      typeParams,
      params,
      supers,
      members,
      span: join(modifiers.span ?? keyword.span, last),
    };
  }

  private whenExpr(): Expr {
    const keyword = this.next();
    const subject = this.at("(") ? this.condition() : null;
    this.skipNewlines();
    const open = this.expect("{", "{");
    this.skipNewlines();
    const entries: WhenEntry[] = [];
    while (!this.at("}")) {
      if (this.at("EOF")) this.unclosed(open);
      const first = this.peek();
      const conditions: Expr[] = [];
      let isElse = false;
      if (this.at("else")) {
        this.next();
        isElse = true;
      } else {
        conditions.push(this.whenCondition());
        while (this.at(",")) {
          this.next();
          this.skipNewlines();
          conditions.push(this.whenCondition());
        }
      }
      this.expect("->", "->");
      const body = this.body();
      entries.push({ kind: "WhenEntry", conditions, isElse, body, span: join(first.span, body.span) });
      this.endOfStatement();
    }
    const close = this.next();
    return { kind: "When", subject, entries, span: join(keyword.span, close.span) };
  }

  /** A `when` condition: a value, or `in xs` / `!in 1..10` about the subject. */
  private whenCondition(): Expr {
    const first = this.peek();
    const negated = this.at("!") && this.peek(1).kind === "in";
    if (!negated && !this.at("in")) return this.expr();
    if (negated) this.next();
    this.next();
    const right = this.infix();
    return { kind: "InCheck", negated, right, span: join(first.span, right.span) };
  }

  private ifExpr(): Expr {
    const keyword = this.next();
    const cond = this.condition();
    const then = this.body();
    let otherwise: Block | null = null;
    // `else` may start the next line.
    let ahead = 0;
    while (this.peek(ahead).kind === "NEWLINE") ahead++;
    if (this.peek(ahead).kind === "else") {
      this.skipNewlines();
      this.next();
      otherwise = this.body();
    }
    return { kind: "If", cond, then, otherwise, span: join(keyword.span, (otherwise ?? then).span) };
  }

  private varDecl(modifiers: Modifiers): VarDecl {
    const keyword = this.next();
    const nameToken = this.expect("IDENT", "변수 이름");
    const name: Ident = { kind: "Ident", text: nameToken.text, span: nameToken.span };
    let type: TypeRef | null = null;
    if (this.at(":")) {
      this.next();
      type = this.typeRef();
    }
    this.expect("=", "= 과 처음 값");
    this.skipNewlines();
    const init = this.expr();
    return { kind: "VarDecl", modifiers, mutable: keyword.kind === "var", name, type, init, span: join(modifiers.span ?? keyword.span, init.span) };
  }

  private typeRef(): TypeRef {
    const nameToken = this.expect("IDENT", "타입 이름");
    const args: TypeRef[] = [];
    let last: Span = nameToken.span;
    if (this.at("<")) {
      this.next();
      args.push(this.typeRef());
      while (this.at(",")) {
        this.next();
        args.push(this.typeRef());
      }
      last = this.expect(">", "> ").span;
    }
    let nullable = false;
    if (this.at("?")) {
      nullable = true;
      last = this.next().span;
    }
    return { kind: "TypeRef", name: nameToken.text, args, nullable, span: join(nameToken.span, last) };
  }

  private expr(): Expr {
    return this.disjunction();
  }

  /**
   * One level of left-associative binary operators. An operator at the end of a line carries the
   * expression on; with `leading`, so does one at the start of the next line (D-24).
   */
  private binaryLevel(ops: BinaryOp[], operand: () => Expr, leading = false): Expr {
    let left = operand();
    for (;;) {
      if (leading && this.at("NEWLINE")) {
        let ahead = 0;
        while (this.peek(ahead).kind === "NEWLINE") ahead++;
        if ((ops as string[]).includes(this.peek(ahead).kind)) this.skipNewlines();
      }
      if (!(ops as string[]).includes(this.peek().kind)) return left;
      const op = this.next().kind as BinaryOp;
      this.skipNewlines();
      const right = operand();
      left = { kind: "Binary", op, left, right, span: join(left.span, right.span) };
    }
  }

  private disjunction(): Expr {
    return this.binaryLevel(["||"], () => this.conjunction(), true);
  }

  private conjunction(): Expr {
    return this.binaryLevel(["&&"], () => this.equality(), true);
  }

  private equality(): Expr {
    return this.binaryLevel(["==", "!="], () => this.comparison());
  }

  private comparison(): Expr {
    return this.binaryLevel(["<", "<=", ">", ">="], () => this.inCheck());
  }

  /** `x in xs`, `x !in 1..10`: looser than `?:`, `..` and `until`, tighter than `<` (Kotlin's order). */
  private inCheck(): Expr {
    const left = this.elvis();
    const negated = this.at("!") && this.peek(1).kind === "in";
    if (!negated && !this.at("in")) return left;
    if (negated) this.next();
    this.next();
    this.skipNewlines();
    const right = this.elvis();
    return { kind: "Binary", op: negated ? "!in" : "in", left, right, span: join(left.span, right.span) };
  }

  /** `a ?: b`, looser than `until` and `..`. A `?:` at the start of the next line goes on with it. */
  private elvis(): Expr {
    let left = this.infix();
    for (;;) {
      if (this.at("NEWLINE")) {
        let ahead = 0;
        while (this.peek(ahead).kind === "NEWLINE") ahead++;
        if (this.peek(ahead).kind === "?:") this.skipNewlines();
      }
      if (!this.at("?:")) return left;
      this.next();
      this.skipNewlines();
      const right = this.infix();
      left = { kind: "Elvis", left, right, span: join(left.span, right.span) };
    }
  }

  /** `until`, `downTo` and `step` are names in Kotlin, used here as infix operators. */
  private infix(): Expr {
    let left = this.rangeTo();
    for (;;) {
      const token = this.peek();
      if (token.kind !== "IDENT" || !["until", "downTo", "step"].includes(token.text)) return left;
      this.next();
      this.skipNewlines();
      const right = this.rangeTo();
      if (token.text === "step") {
        if (left.kind !== "Range" || left.step !== null) {
          throw new MajungError("parse", token.span, "M-PARSE-006", "step은 1..10 step 2처럼 범위 바로 뒤에 써요.");
        }
        left = { ...left, step: right, span: join(left.span, right.span) };
      } else {
        const op = token.text as "until" | "downTo";
        left = { kind: "Range", op, start: left, end: right, step: null, span: join(left.span, right.span) };
      }
    }
  }

  private rangeTo(): Expr {
    const start = this.additive();
    if (!this.at("..")) return start;
    this.next();
    this.skipNewlines();
    const end = this.additive();
    return { kind: "Range", op: "..", start, end, step: null, span: join(start.span, end.span) };
  }

  private additive(): Expr {
    return this.binaryLevel(["+", "-"], () => this.multiplicative());
  }

  private multiplicative(): Expr {
    return this.binaryLevel(["*", "/", "%"], () => this.prefix());
  }

  private prefix(): Expr {
    if (this.at("-") || this.at("!")) {
      const sign = this.next();
      const operand = this.prefix();
      return { kind: "Unary", op: sign.kind as "-" | "!", operand, span: join(sign.span, operand.span) };
    }
    return this.postfix();
  }

  private postfix(): Expr {
    let expr = this.primary();
    for (;;) {
      // A `.` at the start of the next line goes on with the expression (D-24).
      if (this.at("NEWLINE")) {
        let ahead = 0;
        while (this.peek(ahead).kind === "NEWLINE") ahead++;
        if (this.peek(ahead).kind === "." || this.peek(ahead).kind === "?.") this.skipNewlines();
      }
      if (this.at(".") || this.at("?.")) {
        const safe = this.next().kind === "?.";
        const nameToken = this.expect("IDENT", safe ? "?. 뒤의 이름" : ". 뒤의 이름");
        const name: Ident = { kind: "Ident", text: nameToken.text, span: nameToken.span };
        expr = { kind: "Member", object: expr, name, safe, span: join(expr.span, nameToken.span) };
      } else if (this.at("{") && (expr.kind === "Call" || expr.kind === "Name" || expr.kind === "Member")) {
        // A lambda right after a call, on the same line, is its last value: list.filter { it > 0 }.
        const lambda = this.lambda();
        expr =
          expr.kind === "Call"
            ? { ...expr, args: [...expr.args, lambda], span: join(expr.span, lambda.span) }
            : { kind: "Call", callee: expr, typeArgs: [], args: [lambda], span: join(expr.span, lambda.span) };
      } else if (this.at("[")) {
        this.next();
        const index = this.expr();
        const close = this.expect("]", "] ");
        expr = { kind: "Index", object: expr, index, span: join(expr.span, close.span) };
      } else if ((expr.kind === "Name" || expr.kind === "Member") && this.at("(")) {
        expr = this.call(expr, []);
      } else if (expr.kind === "Name" && this.at("<")) {
        const typeArgs = this.tryTypeArgs();
        if (!typeArgs) return expr;
        if (this.at("{")) {
          const lambda = this.lambda();
          expr = { kind: "Call", callee: expr, typeArgs, args: [lambda], span: join(expr.span, lambda.span) };
        } else expr = this.call(expr, typeArgs);
      } else {
        return expr;
      }
    }
  }

  /** `{ a, b -> ... }` or `{ ... }`. */
  private lambda(): Expr {
    const open = this.expect("{", "{");
    this.skipNewlines();
    const params: Ident[] = [];
    let ahead = 0;
    while (this.peek(ahead).kind === "IDENT" && (this.peek(ahead + 1).kind === "," || this.peek(ahead + 1).kind === "->")) {
      if (this.peek(ahead + 1).kind === "->") {
        for (let i = 0; i <= ahead; i += 2) {
          const token = this.next();
          params.push({ kind: "Ident", text: token.text, span: token.span });
          this.next();
        }
        break;
      }
      ahead += 2;
    }
    this.skipNewlines();
    const body: Stmt[] = [];
    while (!this.at("}")) {
      if (this.at("EOF")) this.unclosed(open);
      body.push(this.statement());
      this.endOfStatement();
    }
    const close = this.next();
    return { kind: "Lambda", params, body, span: join(open.span, close.span) };
  }

  /** `<Int>` right before `(` or `{`, as in `mutableListOf<Int>()`. Anything else was a `<` comparison. */
  private tryTypeArgs(): TypeRef[] | null {
    const saved = this.pos;
    try {
      this.next();
      const args = [this.typeRef()];
      while (this.at(",")) {
        this.next();
        args.push(this.typeRef());
      }
      if (this.at(">") && (this.peek(1).kind === "(" || this.peek(1).kind === "{")) {
        this.next();
        return args;
      }
    } catch (error) {
      if (!(error instanceof MajungError)) throw error;
    }
    this.pos = saved;
    return null;
  }

  private call(callee: Name | Member, typeArgs: TypeRef[]): Expr {
    this.expect("(", "(");
    const args: Expr[] = [];
    if (!this.at(")")) {
      args.push(this.expr());
      while (this.at(",")) {
        this.next();
        args.push(this.expr());
      }
    }
    const close = this.expect(")", ") ");
    return { kind: "Call", callee, typeArgs, args, span: join(callee.span, close.span) };
  }

  private name(): Name {
    const token = this.expect("IDENT", "이름");
    return { kind: "Name", name: token.text, span: token.span };
  }

  private primary(): Expr {
    const token = this.peek();
    switch (token.kind) {
      case "INT":
        this.next();
        return { kind: "IntLit", value: Number(token.text), span: token.span };
      case "DOUBLE":
        this.next();
        return { kind: "DoubleLit", value: Number(token.text), span: token.span };
      case "true":
      case "false":
        this.next();
        return { kind: "BoolLit", value: token.kind === "true", span: token.span };
      case "CHAR":
        this.next();
        return { kind: "CharLit", value: decodeEscapes(token.text.slice(1, -1)), span: token.span };
      case "STRING":
        this.next();
        return this.template(token);
      case "IDENT":
        return this.name();
      case "this":
        this.next();
        return { kind: "This", span: token.span };
      case "super":
        this.next();
        return { kind: "Super", span: token.span };
      case "null":
        this.next();
        return { kind: "NullLit", span: token.span };
      case "{":
        return this.lambda();
      case "if":
        return this.ifExpr();
      case "when":
        return this.whenExpr();
      case "(": {
        this.next();
        const inner = this.expr();
        this.expect(")", ") ");
        return inner;
      }
      default:
        return this.unexpected("값이나 식");
    }
  }

  /** Splits a string token into text and `$name` / `${expr}` parts. */
  private template(token: Token): Template {
    const parts: TemplatePart[] = [];
    const base = token.span.start;
    const raw = token.text;
    let text = "";
    let textStart = 1;
    const flush = (until: number) => {
      if (text !== "") {
        parts.push({ kind: "Text", value: text, span: this.positions.span(base + textStart, base + until) });
      }
      text = "";
    };
    let i = 1;
    while (i < raw.length - 1) {
      const c = raw[i]!;
      if (c === "\\") {
        text += decodeEscapes(raw.slice(i, i + 2));
        i += 2;
      } else if (c === "$" && raw[i + 1] === "{") {
        flush(i);
        const open = i;
        let depth = 0;
        let j = i + 1;
        for (; j < raw.length; j++) {
          if (raw[j] === "{") depth++;
          else if (raw[j] === "}" && --depth === 0) break;
          else if (raw[j] === '"') j = skipString(raw, j);
        }
        const inner = new Parser(lex(this.source, { start: base + i + 2, end: base + j }, this.positions), this.source, this.positions);
        if (inner.at("EOF")) {
          throw new MajungError("parse", this.positions.span(base + open, base + j + 1), "M-PARSE-001", "${ } 안에 식이 와야 해요.");
        }
        const expr = inner.expr();
        if (!inner.at("EOF")) inner.unexpected("} ");
        parts.push({ kind: "Insert", expr, span: this.positions.span(base + open, base + j + 1) });
        i = j + 1;
        textStart = i;
      } else if (c === "$" && /[A-Za-z_]/.test(raw[i + 1] ?? "")) {
        flush(i);
        let j = i + 1;
        while (/[A-Za-z0-9_]/.test(raw[j] ?? "")) j++;
        const span = this.positions.span(base + i + 1, base + j);
        parts.push({
          kind: "Insert",
          expr: { kind: "Name", name: raw.slice(i + 1, j), span },
          span: this.positions.span(base + i, base + j),
        });
        i = j;
        textStart = i;
      } else {
        text += c;
        i++;
      }
    }
    flush(raw.length - 1);
    return { kind: "Template", parts, span: token.span };
  }
}

function skipString(raw: string, quote: number): number {
  let j = quote + 1;
  while (j < raw.length && raw[j] !== '"') j += raw[j] === "\\" ? 2 : 1;
  return j;
}

const ESCAPE_VALUES: Record<string, string> = { n: "\n", t: "\t", "\\": "\\", '"': '"', "'": "'", $: "$" };

/** Decodes the escapes the lexer allowed (D-23). */
function decodeEscapes(text: string): string {
  return text.replace(/\\(.)/g, (_, c: string) => ESCAPE_VALUES[c]!);
}

export function formatAst(program: Program): string {
  return formatTree(program);
}
