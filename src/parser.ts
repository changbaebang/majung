import { lex, Positions, type Token, type TokenKind } from "./lexer.ts";
import type { AssignOp, BinaryOp, Expr, Ident, Name, Program, Stmt, Template, TemplatePart, TypeRef } from "./ast.ts";
import { MajungError } from "./errors.ts";
import { join, formatTree, type Span } from "./span.ts";
import { featureLevel, IMPLEMENTED_LEVEL, TOKEN_FEATURES } from "./levels.ts";

const ASSIGN_OPS = new Set<string>(["=", "+=", "-=", "*=", "/=", "%="]);

const describe = (token: Token): string => {
  if (token.kind === "EOF") return "파일 끝";
  if (token.kind === "NEWLINE") return "줄 끝";
  return `"${token.text}"`;
};

/** Token[] → AST by recursive descent. `source` is needed to parse the expressions inside strings. */
export function parse(tokens: Token[], source: string): Program {
  return new Parser(tokens, source).program();
}

class Parser {
  private pos = 0;
  private readonly positions: Positions;

  constructor(
    private readonly tokens: Token[],
    private readonly source: string,
  ) {
    this.positions = new Positions(source);
  }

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
    while (!this.at("EOF")) {
      body.push(this.statement());
      this.endOfStatement();
    }
    const first = this.tokens[0]!.span;
    return { kind: "Program", body, span: join(first, this.peek().span) };
  }

  private endOfStatement(): void {
    if (this.at("EOF")) return;
    this.expect("NEWLINE", "줄 끝");
    this.skipNewlines();
  }

  private statement(): Stmt {
    const token = this.peek();
    if (token.kind === "val" || token.kind === "var") return this.varDecl();
    if (token.kind === "IDENT" && ASSIGN_OPS.has(this.peek(1).kind)) {
      const target = this.name();
      const op = this.next().kind as AssignOp;
      this.skipNewlines();
      const value = this.expr();
      return { kind: "Assign", target, op, value, span: join(target.span, value.span) };
    }
    const expr = this.expr();
    return { kind: "ExprStmt", expr, span: expr.span };
  }

  private varDecl(): Stmt {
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
    return { kind: "VarDecl", mutable: keyword.kind === "var", name, type, init, span: join(keyword.span, init.span) };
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
    return this.additive();
  }

  private binaryLevel(ops: BinaryOp[], operand: () => Expr): Expr {
    let left = operand();
    while ((ops as string[]).includes(this.peek().kind)) {
      const op = this.next().kind as BinaryOp;
      // An operator at the end of a line carries the expression on to the next line (D-24).
      this.skipNewlines();
      const right = operand();
      left = { kind: "Binary", op, left, right, span: join(left.span, right.span) };
    }
    return left;
  }

  private additive(): Expr {
    return this.binaryLevel(["+", "-"], () => this.multiplicative());
  }

  private multiplicative(): Expr {
    return this.binaryLevel(["*", "/", "%"], () => this.prefix());
  }

  private prefix(): Expr {
    if (this.at("-")) {
      const minus = this.next();
      const operand = this.prefix();
      return { kind: "Unary", op: "-", operand, span: join(minus.span, operand.span) };
    }
    return this.postfix();
  }

  private postfix(): Expr {
    const expr = this.primary();
    if (expr.kind === "Name" && this.at("(")) {
      this.next();
      const args: Expr[] = [];
      if (!this.at(")")) {
        args.push(this.expr());
        while (this.at(",")) {
          this.next();
          args.push(this.expr());
        }
      }
      const close = this.expect(")", ") ");
      return { kind: "Call", callee: expr, args, span: join(expr.span, close.span) };
    }
    return expr;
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
        const inner = new Parser(lex(this.source, { start: base + i + 2, end: base + j }, this.positions), this.source);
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
