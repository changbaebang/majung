import type { Expr, Program, Stmt } from "./ast.ts";
import type { CheckResult } from "./check.ts";
import type { ConcatPart, DoubleOp, IntOp, IrExpr, IrProgram, IrStmt, TypeName } from "./ir.ts";
import { join, formatTree } from "./span.ts";

const INT_OPS: Record<string, IntOp> = { "+": "IntAdd", "-": "IntSub", "*": "IntMul", "/": "IntDiv", "%": "IntRem" };
const DOUBLE_OPS: Record<string, DoubleOp> = {
  "+": "DoubleAdd",
  "-": "DoubleSub",
  "*": "DoubleMul",
  "/": "DoubleDiv",
  "%": "DoubleRem",
};

/** Checked AST → IR. Check has already rejected everything that is wrong, so this only translates. */
export function lower(program: Program, checked: CheckResult): IrProgram {
  const typeOf = (expr: Expr): TypeName => checked.types.get(expr)!.kind;

  const arithmetic = (op: string, left: IrExpr, right: IrExpr, type: TypeName, span: IrExpr["span"]): IrExpr => {
    if (type === "String") return { kind: "Concat", parts: [...partsOf(left), ...partsOf(right)], type: "String", span };
    if (type === "Int") return { kind: INT_OPS[op]!, left, right, type: "Int", span };
    return { kind: DOUBLE_OPS[op]!, left, right, type: "Double", span };
  };

  const value = (expr: IrExpr): ConcatPart => ({ kind: "Value", value: expr, span: expr.span });
  /** `"a" + x + y` becomes one Concat with three parts, not two nested ones. */
  const partsOf = (expr: IrExpr): ConcatPart[] => (expr.kind === "Concat" ? expr.parts : [value(expr)]);

  const expr = (node: Expr): IrExpr => {
    const span = node.span;
    switch (node.kind) {
      case "IntLit":
        return { kind: "Int", value: node.value, type: "Int", span };
      case "DoubleLit":
        return { kind: "Double", value: node.value, type: "Double", span };
      case "BoolLit":
        return { kind: "Boolean", value: node.value, type: "Boolean", span };
      case "CharLit":
        return { kind: "Char", value: node.value, type: "Char", span };
      case "Name":
        return { kind: "Local", name: node.name, type: typeOf(node), span };
      case "Template":
        return {
          kind: "Concat",
          parts: node.parts.map((part) =>
            part.kind === "Text" ? { kind: "Text", value: part.value, span: part.span } : { ...value(expr(part.expr)), span: part.span },
          ),
          type: "String",
          span,
        };
      case "Unary": {
        const operand = expr(node.operand);
        return typeOf(node) === "Int"
          ? { kind: "IntNeg", operand, type: "Int", span }
          : { kind: "DoubleNeg", operand, type: "Double", span };
      }
      case "Binary":
        return arithmetic(node.op, expr(node.left), expr(node.right), typeOf(node), span);
      case "Call":
        return {
          kind: "CallBuiltin",
          name: node.callee.name as "println" | "print",
          args: node.args.map(expr),
          type: typeOf(node),
          span,
        };
    }
  };

  const statement = (node: Stmt): IrStmt => {
    switch (node.kind) {
      case "VarDecl": {
        const variable = checked.variables.get(node)!;
        return { kind: "Declare", name: variable.name, mutable: node.mutable, type: variable.type.kind, value: expr(node.init), span: node.span };
      }
      case "Assign": {
        const variable = checked.variables.get(node)!;
        if (node.op === "=") return { kind: "Assign", name: variable.name, value: expr(node.value), span: node.span };
        // x += y is x = x + y, with the operation the checker settled.
        const current: IrExpr = { kind: "Local", name: variable.name, type: variable.type.kind, span: node.target.span };
        const combined = arithmetic(node.op[0]!, current, expr(node.value), variable.type.kind, join(node.target.span, node.value.span));
        return { kind: "Assign", name: variable.name, value: combined, span: node.span };
      }
      case "ExprStmt":
        return { kind: "Eval", expr: expr(node.expr), span: node.span };
    }
  };

  return { kind: "Program", body: program.body.map(statement), span: program.span };
}

export function formatIr(program: IrProgram): string {
  return formatTree(program);
}
