import type { Block, Expr, Program, Stmt } from "./ast.ts";
import type { CheckResult } from "./check.ts";
import type { CompareOp, ConcatPart, DoubleOp, IntOp, IrBranch, IrExpr, IrProgram, IrStmt, TypeName } from "./ir.ts";
import { join, formatTree } from "./span.ts";

const INT_OPS: Record<string, IntOp> = { "+": "IntAdd", "-": "IntSub", "*": "IntMul", "/": "IntDiv", "%": "IntRem" };
const DOUBLE_OPS: Record<string, DoubleOp> = {
  "+": "DoubleAdd",
  "-": "DoubleSub",
  "*": "DoubleMul",
  "/": "DoubleDiv",
  "%": "DoubleRem",
};
const COMPARE_OPS: Record<string, CompareOp> = { "==": "Eq", "!=": "Ne", "<": "Lt", "<=": "Le", ">": "Gt", ">=": "Ge" };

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

  /** A branch of a value `if`: everything but the last line, then the last line as the value. */
  const branch = (block: Block): IrBranch => {
    const last = block.body.at(-1)!;
    if (last.kind !== "ExprStmt") throw new Error("check lets only a value end a value branch");
    return { body: block.body.slice(0, -1).map(statement), value: expr(last.expr) };
  };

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
        if (node.op === "!") return { kind: "Not", operand, type: "Boolean", span };
        return typeOf(node) === "Int"
          ? { kind: "IntNeg", operand, type: "Int", span }
          : { kind: "DoubleNeg", operand, type: "Double", span };
      }
      case "Binary": {
        const left = expr(node.left);
        const right = expr(node.right);
        if (node.op === "&&") return { kind: "And", left, right, type: "Boolean", span };
        if (node.op === "||") return { kind: "Or", left, right, type: "Boolean", span };
        const compare = COMPARE_OPS[node.op];
        if (compare) return { kind: compare, left, right, type: "Boolean", span };
        return arithmetic(node.op, left, right, typeOf(node), span);
      }
      case "Call":
        return {
          kind: "CallBuiltin",
          name: node.callee.name as "println" | "print",
          args: node.args.map(expr),
          type: typeOf(node),
          span,
        };
      case "If":
        return {
          kind: "IfValue",
          cond: expr(node.cond),
          then: branch(node.then),
          otherwise: branch(node.otherwise!),
          type: typeOf(node),
          span,
        };
      case "Range":
        throw new Error("check lets a range stand only in a for");
    }
  };

  const block = (node: Block): IrStmt[] => node.body.map(statement);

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
        if (node.expr.kind === "If") {
          const { cond, then, otherwise } = node.expr;
          return { kind: "If", cond: expr(cond), then: block(then), otherwise: otherwise ? block(otherwise) : null, span: node.span };
        }
        return { kind: "Eval", expr: expr(node.expr), span: node.span };
      case "While":
        return { kind: "While", cond: expr(node.cond), body: block(node.body), span: node.span };
      case "For": {
        const range = node.range;
        if (range.kind !== "Range") throw new Error("check lets a for go over a range only");
        const direction = range.op === ".." ? "up" : range.op === "until" ? "upUntil" : "down";
        return {
          kind: "ForRange",
          name: checked.variables.get(node)!.name,
          direction,
          start: expr(range.start),
          end: expr(range.end),
          step: range.step ? expr(range.step) : null,
          body: block(node.body),
          span: node.span,
        };
      }
      case "Break":
      case "Continue":
        return { kind: node.kind, span: node.span };
    }
  };

  return { kind: "Program", body: program.body.map(statement), span: program.span };
}

export function formatIr(program: IrProgram): string {
  return formatTree(program);
}
