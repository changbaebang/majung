import type { Span } from "./span.ts";

// IR: the checked program, with every operation settled (Int or Double, adding or joining text)
// and every expression carrying its Kotlin type name. Codegen only has to write it out.

export type TypeName = "Int" | "Double" | "Boolean" | "Char" | "String" | "Unit";

export type IrProgram = { kind: "Program"; body: IrStmt[]; span: Span };

export type IrStmt =
  | { kind: "Declare"; name: string; mutable: boolean; type: TypeName; value: IrExpr; span: Span }
  | { kind: "Assign"; name: string; value: IrExpr; span: Span }
  | { kind: "Eval"; expr: IrExpr; span: Span }
  | { kind: "If"; cond: IrExpr; then: IrStmt[]; otherwise: IrStmt[] | null; span: Span }
  | { kind: "While"; cond: IrExpr; body: IrStmt[]; span: Span }
  /** `for (name in start..end step step)`: start, end and step are worked out once, before the loop. */
  | {
      kind: "ForRange";
      name: string;
      direction: "up" | "upUntil" | "down";
      start: IrExpr;
      end: IrExpr;
      step: IrExpr | null;
      body: IrStmt[];
      span: Span;
    }
  | { kind: "Break" | "Continue"; span: Span }
  /** Statements in a scope of their own, such as a `when` together with the subject it worked out first. */
  | { kind: "Block"; body: IrStmt[]; span: Span }
  | { kind: "Function"; name: string; params: string[]; body: IrStmt[]; span: Span }
  | { kind: "Return"; value: IrExpr | null; span: Span };

export type IntOp = "IntAdd" | "IntSub" | "IntMul" | "IntDiv" | "IntRem";
export type DoubleOp = "DoubleAdd" | "DoubleSub" | "DoubleMul" | "DoubleDiv" | "DoubleRem";
export type CompareOp = "Eq" | "Ne" | "Lt" | "Le" | "Gt" | "Ge";

/** A branch of a value `if`: statements to run, then the value. */
export type IrBranch = { body: IrStmt[]; value: IrExpr };

export type IrExpr =
  | { kind: "Int"; value: number; type: "Int"; span: Span }
  | { kind: "Double"; value: number; type: "Double"; span: Span }
  | { kind: "Boolean"; value: boolean; type: "Boolean"; span: Span }
  | { kind: "Char"; value: string; type: "Char"; span: Span }
  | { kind: "Local"; name: string; type: TypeName; span: Span }
  | { kind: IntOp; left: IrExpr; right: IrExpr; type: "Int"; span: Span }
  | { kind: DoubleOp; left: IrExpr; right: IrExpr; type: "Double"; span: Span }
  | { kind: "IntNeg"; operand: IrExpr; type: "Int"; span: Span }
  | { kind: "DoubleNeg"; operand: IrExpr; type: "Double"; span: Span }
  | { kind: CompareOp; left: IrExpr; right: IrExpr; type: "Boolean"; span: Span }
  | { kind: "And" | "Or"; left: IrExpr; right: IrExpr; type: "Boolean"; span: Span }
  | { kind: "Not"; operand: IrExpr; type: "Boolean"; span: Span }
  | { kind: "IfValue"; cond: IrExpr; then: IrBranch; otherwise: IrBranch; type: TypeName; span: Span }
  /** Text joined from parts. A part that is not a String is turned into text the way Kotlin prints it. */
  | { kind: "Concat"; parts: ConcatPart[]; type: "String"; span: Span }
  | { kind: "CallBuiltin"; name: "println" | "print"; args: IrExpr[]; type: TypeName; span: Span }
  | { kind: "CallFunction"; name: string; args: IrExpr[]; type: TypeName; span: Span }
  /** `body` with `name` standing for `value`, worked out once (the subject of a value `when`). */
  | { kind: "Let"; name: string; value: IrExpr; body: IrExpr; type: TypeName; span: Span };

export type ConcatPart = { kind: "Text"; value: string; span: Span } | { kind: "Value"; value: IrExpr; span: Span };
