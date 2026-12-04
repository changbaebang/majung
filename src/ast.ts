import type { Span } from "./span.ts";

// The AST keeps the shape of the source. Names are not resolved and nothing has a type yet;
// that is the job of check.ts. Every node has the span from its first to its last token.

export type Program = { kind: "Program"; body: Stmt[]; span: Span };

export type TypeRef = { kind: "TypeRef"; name: string; args: TypeRef[]; nullable: boolean; span: Span };

export type Stmt = VarDecl | Assign | ExprStmt | While | For | Jump | FunDecl | Return | ClassDecl | Import;

/** `import java.util.PriorityQueue`: the one import 마중 knows (D-10). */
export type Import = { kind: "Import"; path: Ident[]; span: Span };

/** `private`, `protected`, `open`, `override`, `abstract` in front of a declaration. */
export type Modifiers = { visibility: "private" | "protected" | null; open: boolean; override: boolean; abstract: boolean; span: Span | null };

export type VarDecl = {
  kind: "VarDecl";
  /** Only for a property in a class body. */
  modifiers: Modifiers;
  mutable: boolean;
  name: Ident;
  type: TypeRef | null;
  init: Expr;
  span: Span;
};

export type AssignOp = "=" | "+=" | "-=" | "*=" | "/=" | "%=";

export type Assign = { kind: "Assign"; target: Name | Index | Member; op: AssignOp; value: Expr; span: Span };

export type ExprStmt = { kind: "ExprStmt"; expr: Expr; span: Span };

/** `{ ... }`, or a single statement written where a block could be. */
export type Block = { kind: "Block"; body: Stmt[]; braces: boolean; span: Span };

export type While = { kind: "While"; cond: Expr; body: Block; span: Span };

export type For = { kind: "For"; variable: Ident; range: Expr; body: Block; span: Span };

export type Jump = { kind: "Break" | "Continue"; span: Span };

export type Param = { kind: "Param"; name: Ident; type: TypeRef; span: Span };

/** `fun name(a: Int): Int { ... }`. Without a return type it returns nothing (Unit). */
export type FunDecl = {
  kind: "FunDecl";
  modifiers: Modifiers;
  /** `fun <T> name(...)`. */
  typeParams: Ident[];
  name: Ident;
  params: Param[];
  returns: TypeRef | null;
  /** Null for an abstract method or a method of an interface. */
  body: Block | null;
  span: Span;
};

/** A constructor parameter; with `val` or `var` it is also a property. */
/** `fallback`: a default value, `order: Comparator<T>? = null`; only 마중 structures write one (D-118). */
export type CtorParam = {
  kind: "CtorParam";
  modifiers: Modifiers;
  property: "val" | "var" | null;
  name: Ident;
  type: TypeRef;
  fallback?: Expr;
  span: Span;
};

/**
 * One type after `:`. A parent class has `( )` with the values its constructor gets (`A(x)`);
 * an interface has none (`args` is null).
 */
export type SuperCall = { kind: "SuperCall"; name: Ident; typeArgs: TypeRef[]; args: Expr[] | null; span: Span };

/** A class, or with `isInterface` an interface. */
export type ClassDecl = {
  kind: "ClassDecl";
  isInterface: boolean;
  modifiers: Modifiers;
  name: Ident;
  typeParams: Ident[];
  params: CtorParam[];
  supers: SuperCall[];
  members: (VarDecl | FunDecl)[];
  span: Span;
};

export type Return = { kind: "Return"; value: Expr | null; span: Span };

export type Ident = { kind: "Ident"; text: string; span: Span };

export type Expr =
  | IntLit
  | DoubleLit
  | BoolLit
  | CharLit
  | Template
  | Name
  | Binary
  | Unary
  | Call
  | If
  | When
  | Range
  | Member
  | Index
  | This
  | Super
  | InCheck
  | NullLit
  | Elvis
  | Lambda;

/** `null`. */
export type NullLit = { kind: "NullLit"; span: Span };

/** `a ?: b`: a, or b when a is null. */
export type Elvis = { kind: "Elvis"; left: Expr; right: Expr; span: Span };

/** `{ x -> x * 2 }` or `{ it * 2 }`. The last line, if it is a value, is what the lambda gives back. */
export type Lambda = { kind: "Lambda"; params: Ident[]; body: Stmt[]; span: Span };

export type IntLit = { kind: "IntLit"; value: number; span: Span };
export type DoubleLit = { kind: "DoubleLit"; value: number; span: Span };
export type BoolLit = { kind: "BoolLit"; value: boolean; span: Span };
export type CharLit = { kind: "CharLit"; value: string; span: Span };

/** A string literal. Text parts have their escapes already decoded; `$x` and `${x}` are expressions. */
export type Template = { kind: "Template"; parts: TemplatePart[]; span: Span };
export type TemplatePart = { kind: "Text"; value: string; span: Span } | { kind: "Insert"; expr: Expr; span: Span };

export type Name = { kind: "Name"; name: string; span: Span };

export type ArithmeticOp = "+" | "-" | "*" | "/" | "%";
export type CompareOp = "==" | "!=" | "<" | "<=" | ">" | ">=";
export type LogicOp = "&&" | "||";
/** `x in xs`, `x !in 1..10`. */
export type InOp = "in" | "!in";
export type BinaryOp = ArithmeticOp | CompareOp | LogicOp | InOp;
export type Binary = { kind: "Binary"; op: BinaryOp; left: Expr; right: Expr; span: Span };

export type Unary = { kind: "Unary"; op: "-" | "!"; operand: Expr; span: Span };

/** `f(x)`, `f<Int>()`, or a method `list.add(x)`. */
export type Call = { kind: "Call"; callee: Name | Member; typeArgs: TypeRef[]; args: Expr[]; span: Span };

/** `object.name`: a property such as `list.size`, or the method of a Call. `safe` is `object?.name`. */
export type Member = { kind: "Member"; object: Expr; name: Ident; safe: boolean; span: Span };

/** `in xs` or `!in 1..10` as a condition of `when (subject)`: the subject is the left side. */
export type InCheck = { kind: "InCheck"; negated: boolean; right: Expr; span: Span };

/** `this` inside a class. */
export type This = { kind: "This"; span: Span };

/** `super`, which only stands in front of `.method(...)`. */
export type Super = { kind: "Super"; span: Span };

/** `object[index]`. */
export type Index = { kind: "Index"; object: Expr; index: Expr; span: Span };

/** `if` is an expression in Kotlin. Used as a statement, it sits in an ExprStmt. */
export type If = { kind: "If"; cond: Expr; then: Block; otherwise: Block | null; span: Span };

/** `a..b`, `a until b`, `a downTo b`, each with an optional `step s`. */
export type Range = { kind: "Range"; op: ".." | "until" | "downTo"; start: Expr; end: Expr; step: Expr | null; span: Span };

/** One `conditions -> body` line of a `when`; `else` has no conditions. */
export type WhenEntry = { kind: "WhenEntry"; conditions: Expr[]; isElse: boolean; body: Block; span: Span };

/** `when (subject) { ... }` compares with ==; `when { ... }` checks each condition. */
export type When = { kind: "When"; subject: Expr | null; entries: WhenEntry[]; span: Span };
