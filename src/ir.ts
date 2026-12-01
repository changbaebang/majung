import type { Span } from "./span.ts";

// IR: the checked program, with every operation settled (Int or Double, adding or joining text)
// and every expression carrying its Kotlin type name. Codegen only has to write it out.

export type TypeName = "Int" | "Double" | "Boolean" | "Char" | "String" | "Unit";

export type IrProgram = { kind: "Program"; body: IrStmt[]; span: Span };

export type IrStmt =
  | { kind: "Declare"; name: string; mutable: boolean; type: TypeName; value: IrExpr; span: Span }
  | { kind: "Assign"; name: string; value: IrExpr; span: Span }
  | { kind: "Eval"; expr: IrExpr; span: Span };

export type IntOp = "IntAdd" | "IntSub" | "IntMul" | "IntDiv" | "IntRem";
export type DoubleOp = "DoubleAdd" | "DoubleSub" | "DoubleMul" | "DoubleDiv" | "DoubleRem";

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
  /** Text joined from parts. A part that is not a String is turned into text the way Kotlin prints it. */
  | { kind: "Concat"; parts: ConcatPart[]; type: "String"; span: Span }
  | { kind: "CallBuiltin"; name: "println" | "print"; args: IrExpr[]; type: TypeName; span: Span };

export type ConcatPart = { kind: "Text"; value: string; span: Span } | { kind: "Value"; value: IrExpr; span: Span };
