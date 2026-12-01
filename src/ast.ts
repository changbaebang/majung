import type { Span } from "./span.ts";

// The AST keeps the shape of the source. Names are not resolved and nothing has a type yet;
// that is the job of check.ts. Every node has the span from its first to its last token.

export type Program = { kind: "Program"; body: Stmt[]; span: Span };

export type TypeRef = { kind: "TypeRef"; name: string; args: TypeRef[]; nullable: boolean; span: Span };

export type Stmt = VarDecl | Assign | ExprStmt;

export type VarDecl = {
  kind: "VarDecl";
  mutable: boolean;
  name: Ident;
  type: TypeRef | null;
  init: Expr;
  span: Span;
};

export type AssignOp = "=" | "+=" | "-=" | "*=" | "/=" | "%=";

export type Assign = { kind: "Assign"; target: Name; op: AssignOp; value: Expr; span: Span };

export type ExprStmt = { kind: "ExprStmt"; expr: Expr; span: Span };

export type Ident = { kind: "Ident"; text: string; span: Span };

export type Expr = IntLit | DoubleLit | BoolLit | CharLit | Template | Name | Binary | Unary | Call;

export type IntLit = { kind: "IntLit"; value: number; span: Span };
export type DoubleLit = { kind: "DoubleLit"; value: number; span: Span };
export type BoolLit = { kind: "BoolLit"; value: boolean; span: Span };
export type CharLit = { kind: "CharLit"; value: string; span: Span };

/** A string literal. Text parts have their escapes already decoded; `$x` and `${x}` are expressions. */
export type Template = { kind: "Template"; parts: TemplatePart[]; span: Span };
export type TemplatePart = { kind: "Text"; value: string; span: Span } | { kind: "Insert"; expr: Expr; span: Span };

export type Name = { kind: "Name"; name: string; span: Span };

export type BinaryOp = "+" | "-" | "*" | "/" | "%";
export type Binary = { kind: "Binary"; op: BinaryOp; left: Expr; right: Expr; span: Span };

export type Unary = { kind: "Unary"; op: "-"; operand: Expr; span: Span };

export type Call = { kind: "Call"; callee: Name; args: Expr[]; span: Span };
