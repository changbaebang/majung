import type { Span } from "./span.ts";
import { MajungError } from "./errors.ts";

export const KEYWORDS = [
  "val",
  "var",
  "fun",
  "if",
  "else",
  "when",
  "while",
  "for",
  "in",
  "return",
  "break",
  "continue",
  "class",
  "interface",
  "this",
  "super",
  "null",
  "true",
  "false",
  "import",
] as const;

/** Longest first, so `+=` wins over `+`. */
const OPERATORS = [
  "?.", "?:", "..", "->", "==", "!=", "<=", ">=", "&&", "||", "!!", "++", "--",
  "+=", "-=", "*=", "/=", "%=",
  "+", "-", "*", "/", "%", "=", "<", ">", "!", "?", ":", ".", ",", "(", ")", "{", "}", "[", "]",
] as const;

export type Keyword = (typeof KEYWORDS)[number];
export type Operator = (typeof OPERATORS)[number];
export type TokenKind = "IDENT" | "INT" | "DOUBLE" | "CHAR" | "STRING" | "NEWLINE" | "EOF" | Keyword | Operator;

/** `text` is always the source at `span` (empty for EOF and an added NEWLINE). */
export type Token = { kind: TokenKind; text: string; span: Span };

const KEYWORD_SET = new Set<string>(KEYWORDS);
const ESCAPES = new Set(["n", "t", "\\", '"', "'", "$"]);
const INT_MAX = 2147483647;

const isDigit = (c: string | undefined) => c !== undefined && c >= "0" && c <= "9";
const isIdentStart = (c: string | undefined) =>
  c !== undefined && ((c >= "a" && c <= "z") || (c >= "A" && c <= "Z") || c === "_");
const isIdentPart = (c: string | undefined) => isIdentStart(c) || isDigit(c);
const isNonAsciiLetter = (c: string | undefined) => c !== undefined && c > "\u007f" && /\p{L}/u.test(c);

/** Line and column for every offset, computed once per source. */
export class Positions {
  private readonly lineStarts: number[] = [0];
  constructor(
    readonly source: string,
    /** The 마중 structure's file this source is (`마중/Stack.kt`), if it is one. */
    readonly file?: string,
  ) {
    for (let i = 0; i < source.length; i++) if (source[i] === "\n") this.lineStarts.push(i + 1);
  }
  span(start: number, end: number): Span {
    let low = 0;
    let high = this.lineStarts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (this.lineStarts[mid]! <= start) low = mid;
      else high = mid - 1;
    }
    const span: Span = { line: low + 1, column: start - this.lineStarts[low]! + 1, start, end };
    if (this.file !== undefined) span.file = this.file;
    return span;
  }
}

const show = (c: string | undefined) => (c === undefined ? "파일 끝" : c === "\n" ? "줄 끝" : `"${c}"`);

/**
 * Source → tokens. With `range`, lexes only that part of the source (a `${...}` inside a string),
 * keeping offsets, lines and columns of the whole file.
 */
export function lex(source: string, range?: { start: number; end: number }, positions = new Positions(source)): Token[] {
  const tokens: Token[] = [];
  const end = range?.end ?? source.length;
  let i = range?.start ?? (source.startsWith("﻿") ? 1 : 0);
  /** Open brackets; a newline inside ( or [ does not end a statement (D-24). */
  const brackets: string[] = [];

  const fail = (start: number, stop: number, code: string, detail: string): never => {
    throw new MajungError("lex", positions.span(start, stop), code, detail);
  };
  const push = (kind: TokenKind, start: number, stop: number) => {
    tokens.push({ kind, text: source.slice(start, stop), span: positions.span(start, stop) });
  };
  const pushNewline = (start: number, stop: number) => {
    const last = tokens.at(-1);
    if (!last || last.kind === "NEWLINE") return;
    const top = brackets.at(-1);
    if (top === "(" || top === "[") return;
    push("NEWLINE", start, stop);
  };

  while (i < end) {
    const c = source[i]!;
    const start = i;

    if (c === " " || c === "\t" || (c === "\r" && source[i + 1] !== "\n")) {
      i++;
    } else if (c === "\n" || c === "\r") {
      // CRLF is one newline that starts at the \r, so lines and columns match LF files.
      i += c === "\r" ? 2 : 1;
      pushNewline(start, i);
    } else if (c === "/" && source[i + 1] === "/") {
      while (i < end && source[i] !== "\n" && source[i] !== "\r") i++;
    } else if (c === "/" && source[i + 1] === "*") {
      // Kotlin block comments nest.
      let depth = 0;
      while (i < end) {
        if (source[i] === "/" && source[i + 1] === "*") {
          depth++;
          i += 2;
        } else if (source[i] === "*" && source[i + 1] === "/") {
          depth--;
          i += 2;
          if (depth === 0) break;
        } else i++;
      }
      if (depth !== 0) fail(start, start + 2, "M-LEX-008", "/* 로 연 주석이 닫히지 않았어요. */ 로 닫아 주세요.");
    } else if (isDigit(c)) {
      while (isDigit(source[i])) i++;
      let kind: TokenKind = "INT";
      if (source[i] === "." && isDigit(source[i + 1])) {
        kind = "DOUBLE";
        i++;
        while (isDigit(source[i])) i++;
      }
      if (isIdentPart(source[i]) || (source[i] === "." && isDigit(source[i + 1]))) {
        while (isIdentPart(source[i]) || source[i] === ".") i++;
        fail(start, i, "M-LEX-004", `"${source.slice(start, i)}" 같은 숫자 모양은 쓰지 않아요. 12나 1.5처럼 써 주세요.`);
      }
      if (kind === "INT" && Number(source.slice(start, i)) > INT_MAX) {
        fail(start, i, "M-LEX-005", `Int에는 ${INT_MAX}까지만 담을 수 있어요.`);
      }
      push(kind, start, i);
    } else if (isIdentStart(c)) {
      while (isIdentPart(source[i])) i++;
      if (isNonAsciiLetter(source[i])) {
        while (isIdentPart(source[i]) || isNonAsciiLetter(source[i])) i++;
        fail(start, i, "M-LEX-006", "이름에는 영어 글자, 숫자, _만 쓸 수 있어요.");
      }
      const text = source.slice(start, i);
      push(KEYWORD_SET.has(text) ? (text as Keyword) : "IDENT", start, i);
    } else if (isNonAsciiLetter(c)) {
      while (isIdentPart(source[i]) || isNonAsciiLetter(source[i])) i++;
      fail(start, i, "M-LEX-006", "이름에는 영어 글자, 숫자, _만 쓸 수 있어요. 한글은 문자열(\"...\")과 주석 안에만 써요.");
    } else if (c === '"') {
      if (source.startsWith('"""', i)) fail(i, i + 3, "M-LEX-010", '""" 로 쓰는 문자열은 쓰지 않아요. "..." 와 \\n 을 써 주세요.');
      i = scanString(source, i + 1, end, fail);
      push("STRING", start, i);
    } else if (c === "'") {
      i++;
      if (source[i] === "\\") {
        if (!ESCAPES.has(source[i + 1] ?? "")) fail(i, i + 2, "M-LEX-003", `${show(source[i + 1])} 앞의 \\ 는 쓸 수 없어요. \\n, \\t, \\\\, \\', \\", \\$ 만 써요.`);
        i += 2;
      } else if (source[i] === "'" || source[i] === "\n" || i >= end) {
        fail(start, i, "M-LEX-009", "문자는 'a'처럼 따옴표 안에 한 글자를 써요.");
      } else i++;
      if (source[i] !== "'") fail(start, i, "M-LEX-009", "문자는 'a'처럼 따옴표 안에 한 글자를 써요. 여러 글자는 \"...\" 문자열로 써 주세요.");
      i++;
      push("CHAR", start, i);
    } else if (c === ";") {
      fail(i, i + 1, "M-LEX-007", "마중에서는 세미콜론(;)을 쓰지 않아요. 문장마다 줄을 바꿔 주세요.");
    } else {
      const op = OPERATORS.find((each) => source.startsWith(each, i));
      if (!op) fail(i, i + 1, "M-LEX-001", `${show(c)}은(는) 마중에서 쓰지 않는 글자예요.`);
      i += op!.length;
      if (op === "(" || op === "[" || op === "{") brackets.push(op);
      if (op === ")" || op === "]" || op === "}") brackets.pop();
      push(op!, start, i);
    }
  }

  if (!range) {
    // A file that ends without a newline still ends its last statement.
    if (tokens.length > 0 && tokens.at(-1)!.kind !== "NEWLINE") push("NEWLINE", end, end);
    push("EOF", end, end);
  } else {
    push("EOF", end, end);
  }
  return tokens;
}

/** Scans the body of a string from just after its opening quote; returns the offset after the closing quote. */
function scanString(
  source: string,
  from: number,
  end: number,
  fail: (start: number, stop: number, code: string, detail: string) => never,
): number {
  let i = from;
  while (i < end && source[i] !== '"') {
    const c = source[i]!;
    if (c === "\n") break;
    if (c === "\\") {
      if (!ESCAPES.has(source[i + 1] ?? "")) {
        fail(i, i + 2, "M-LEX-003", `${show(source[i + 1])} 앞의 \\ 는 쓸 수 없어요. \\n, \\t, \\\\, \\', \\", \\$ 만 써요.`);
      }
      i += 2;
    } else if (c === "$" && source[i + 1] === "{") {
      // Find the matching }, skipping strings inside the expression.
      const open = i;
      let depth = 0;
      i += 1;
      while (i < end) {
        const d = source[i];
        if (d === "\n") break;
        if (d === "{") depth++;
        else if (d === "}") {
          depth--;
          if (depth === 0) break;
        } else if (d === '"') {
          i = scanString(source, i + 1, end, fail) - 1;
        }
        i++;
      }
      if (source[i] !== "}") fail(open, i, "M-LEX-002", "${ 로 연 곳이 } 로 닫히지 않았어요.");
      i++;
    } else i++;
  }
  if (source[i] !== '"') fail(from - 1, i, "M-LEX-002", '문자열이 닫히지 않았어요. 같은 줄에서 " 로 닫아 주세요.');
  return i + 1;
}

/** One token per line: `1:5 4-7 val "val"` (line:column, start-end, kind, text). */
export function formatTokens(tokens: Token[]): string {
  return tokens
    .map(({ kind, text, span }) => `${span.line}:${span.column} ${span.start}-${span.end} ${kind} ${JSON.stringify(text)}\n`)
    .join("");
}
