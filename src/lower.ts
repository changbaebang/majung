import type { Assign, Block, ClassDecl, Expr, Index, Lambda, Member, Program, Stmt, When } from "./ast.ts";
import type { CheckResult } from "./check.ts";
import type { CompareOp, ConcatPart, DoubleOp, IntOp, IrBranch, IrClass, IrExpr, IrProgram, IrStmt, Owner, TypeName } from "./ir.ts";
import { inStructure, join, formatTree } from "./span.ts";
import { classType, hasElems, isCollection, isMap, isSet, nonNull, typeName, type Type } from "./types.ts";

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
  const typeOf = (expr: Expr): TypeName => typeName(checked.types.get(expr)!);
  const ownerOf = (type: Type): Owner => {
    type = nonNull(type);
    if (type.kind === "PriorityQueue") return "pq";
    return isCollection(type) ? "list" : isSet(type) ? "set" : isMap(type) ? "map" : type.kind === "Collection" ? "coll" : "string";
  };
  const ofWhat = (expr: Expr): Owner => ownerOf(checked.types.get(expr)!);
  /** `==` that asks equals() rather than JavaScript's ===: what collections hold, and boxed values of a T. */
  const deepEquals = (type: Type) => {
    type = nonNull(type);
    return hasElems(type) || isMap(type) || type.kind === "TypeParam";
  };
  const SIMPLE = ["Local", "Int", "Double", "Boolean", "Char"];
  /** `body` given `value` worked out once, in a name of its own unless it can simply be read again. */
  const withValue = (value: IrExpr, body: (read: IrExpr) => IrExpr): IrExpr => {
    if (SIMPLE.includes(value.kind)) return body(value);
    const name = `$t${++temps}`;
    const result = body({ kind: "Local", name, type: value.type, span: value.span });
    return { kind: "Let", name, value, body: result, type: result.type, span: result.span };
  };
  /** `x in a..b`: the two ends, then the value, each worked out once as Kotlin does (s08), then two comparisons. */
  const inRange = (element: IrExpr, range: Extract<Expr, { kind: "Range" }>, span: IrExpr["span"]): IrExpr =>
    withValue(expr(range.start), (start) =>
      withValue(expr(range.end), (end) =>
        withValue(element, (x): IrExpr => {
          const [low, high] = range.op === "downTo" ? [end, start] : [start, end];
          const top: IrExpr = { kind: range.op === "until" ? "Lt" : "Le", left: x, right: high, type: "Boolean", span };
          return { kind: "And", left: { kind: "Le", left: low, right: x, type: "Boolean", span }, right: top, type: "Boolean", span };
        }),
      ),
    );
  /** `x in c` for a list, set, map or Collection, and `!in`. */
  const inCheck = (element: IrExpr, right: Expr, negated: boolean, span: IrExpr["span"]): IrExpr => {
    const found: IrExpr =
      right.kind === "Range"
        ? inRange(element, right, span)
        : { kind: "In", element, container: expr(right), of: ofWhat(right), type: "Boolean", span };
    return negated ? { kind: "Not", operand: found, type: "Boolean", span } : found;
  };
  /** Names for values the program works out once; `$` keeps them apart from Kotlin names. */
  let temps = 0;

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

  /** Every expression, with a null check where check asked for one (a platform value used as non-null). */
  const expr = (node: Expr): IrExpr => {
    const value = exprOf(node);
    if (!checked.nullChecks.has(node)) return value;
    const type = checked.types.get(node);
    const from = type?.kind === "Nullable" && type.generic ? "Heap" : "PriorityQueue";
    return { kind: "NotNull", value, from, type: value.type, span: node.span };
  };

  const NULL = (span: IrExpr["span"]): IrExpr => ({ kind: "Null", type: "Nothing?", span });
  /** `a?.b`: null when the receiver is null, otherwise what `build` makes of it; the receiver is worked out once. */
  const receiving = (object: Expr, safe: boolean, type: TypeName, span: IrExpr["span"], build: (receiver: IrExpr) => IrExpr): IrExpr => {
    if (!safe) return build(expr(object));
    return withValue(expr(object), (receiver) => ({
      kind: "IfValue",
      cond: { kind: "Eq", left: receiver, right: NULL(span), type: "Boolean", span },
      then: { body: [], value: NULL(span) },
      otherwise: { body: [], value: build(receiver) },
      type,
      span,
    }));
  };

  const lambda = (node: Lambda): IrExpr => {
    const declared = checked.lambdas.get(node)!;
    const params = declared.map((param) => param.name);
    const paramTypes = declared.map((param) => typeName(param.type));
    const gives = checked.types.get(node)!;
    const last = node.body.at(-1);
    const valued = gives.kind !== "Unit" && last?.kind === "ExprStmt";
    return {
      kind: "Lambda",
      params,
      paramTypes,
      body: (valued ? node.body.slice(0, -1) : node.body).map(statement),
      result: valued ? expr(last.expr) : null,
      type: "Lambda",
      span: node.span,
    };
  };

  const exprOf = (node: Expr): IrExpr => {
    const span = node.span;
    switch (node.kind) {
      case "NullLit":
        return NULL(span);
      case "Elvis":
        return withValue(expr(node.left), (left) => ({
          kind: "IfValue",
          cond: { kind: "Eq", left, right: NULL(span), type: "Boolean", span },
          then: { body: [], value: expr(node.right) },
          otherwise: { body: [], value: left },
          type: typeOf(node),
          span,
        }));
      case "Lambda":
        return lambda(node);
      case "IntLit":
        return { kind: "Int", value: node.value, type: "Int", span };
      case "DoubleLit":
        return { kind: "Double", value: node.value, type: "Double", span };
      case "BoolLit":
        return { kind: "Boolean", value: node.value, type: "Boolean", span };
      case "CharLit":
        return { kind: "Char", value: node.value, type: "Char", span };
      case "Name": {
        const prop = checked.fields.get(node);
        if (prop) return { kind: "GetField", object: { kind: "This", type: prop.owner.name, span }, field: prop.field, type: typeOf(node), span };
        return { kind: "Local", name: node.name, type: typeOf(node), span };
      }
      case "This":
        return { kind: "This", type: typeOf(node), span };
      case "Super":
        throw new Error("check lets super stand only in front of a method call");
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
        if (node.op === "in" || node.op === "!in") return inCheck(expr(node.left), node.right, node.op === "!in", span);
        const left = expr(node.left);
        const right = expr(node.right);
        if (node.op === "&&") return { kind: "And", left, right, type: "Boolean", span };
        if (node.op === "||") return { kind: "Or", left, right, type: "Boolean", span };
        if ((node.op === "==" || node.op === "!=") && (deepEquals(checked.types.get(node.left)!) || deepEquals(checked.types.get(node.right)!))) {
          return { kind: node.op === "==" ? "Equals" : "NotEquals", left, right, type: "Boolean", span };
        }
        const compare = COMPARE_OPS[node.op];
        if (compare) return { kind: compare, left, right, type: "Boolean", span };
        return arithmetic(node.op, left, right, typeOf(node), span);
      }
      case "Call": {
        const callee = node.callee;
        const method = checked.methods.get(node);
        if (method) {
          if (method.via === "super") return { kind: "CallSuper", method: method.method.js, args: node.args.map(expr), type: typeOf(node), span };
          if (method.via === "this") {
            const receiver: IrExpr = { kind: "This", type: method.method.owner.name, span: callee.span };
            return { kind: "CallMethod", receiver, method: method.method.js, args: node.args.map(expr), type: typeOf(node), span };
          }
          const member = callee as Member;
          return receiving(member.object, member.safe, typeOf(node), span, (receiver) => ({
            kind: "CallMethod",
            receiver,
            method: method.method.js,
            args: node.args.map(expr),
            type: typeOf(node),
            span,
          }));
        }
        const made = checked.constructs.get(node);
        if (made) {
          // A value left out takes the parameter's default (only `null`, in 마중 Heap, D-118).
          const missing = made.decl.params.slice(node.args.length).map((param) => NULL(param.span));
          return { kind: "New", className: made.name, args: [...node.args.map(expr), ...missing], type: typeOf(node), span };
        }
        if (callee.kind === "Member") {
          const member = checked.members.get(node)!;
          // count() with no lambda is the size; sumOf adds Ints (wrapping) or Doubles.
          const name =
            member.name === "count" && node.args.length === 0
              ? "size"
              : member.name === "sumOf"
                ? (nonNull(checked.types.get(node)!).kind === "Int" ? "sumOfInt" : "sumOfDouble")
                : member.name;
          const of = member.owner === "Collection" && name !== "size" ? "coll" : ofWhat(callee.object);
          return receiving(callee.object, callee.safe, typeOf(node), span, (receiver) => ({
            kind: "Method",
            of,
            name,
            receiver,
            args: node.args.map(expr),
            type: typeOf(node),
            span,
          }));
        }
        if (checked.calls.has(node)) {
          return { kind: "CallFunction", name: callee.name, args: node.args.map(expr), type: typeOf(node), span };
        }
        if (["listOf", "mutableListOf", "ArrayDeque"].includes(callee.name)) {
          return { kind: "NewList", items: node.args.map(expr), type: typeOf(node), span };
        }
        if (callee.name === "mutableSetOf") return { kind: "NewSet", items: node.args.map(expr), type: typeOf(node), span };
        if (callee.name === "mutableMapOf") return { kind: "NewMap", type: typeOf(node), span };
        if (["repeat", "compareBy", "PriorityQueue", "MutableList"].includes(callee.name)) {
          const name = callee.name === "PriorityQueue" ? "priorityQueue" : callee.name === "MutableList" ? "mutableList" : callee.name;
          return { kind: "Std", name, args: node.args.map(expr), type: typeOf(node), span };
        }
        if (callee.name === "maxOf" || callee.name === "minOf") {
          const [left, right] = node.args.map(expr);
          return { kind: callee.name === "maxOf" ? "MaxOf" : "MinOf", left: left!, right: right!, type: typeOf(node), span };
        }
        return {
          kind: "CallBuiltin",
          name: callee.name as "println" | "print",
          args: node.args.map(expr),
          type: typeOf(node),
          span,
        };
      }
      case "Member": {
        const prop = checked.fields.get(node);
        if (prop) {
          return receiving(node.object, node.safe, typeOf(node), span, (object) => ({ kind: "GetField", object, field: prop.field, type: typeOf(node), span }));
        }
        const member = checked.members.get(node)!;
        const of = ofWhat(node.object);
        return receiving(node.object, node.safe, typeOf(node), span, (receiver) => ({ kind: "Method", of, name: member.name, receiver, args: [], type: typeOf(node), span }));
      }
      case "Index": {
        const of = ofWhat(node.object);
        return { kind: "GetIndex", object: expr(node.object), index: expr(node.index), of: of === "list" || of === "map" ? of : "string", type: typeOf(node), span };
      }
      case "If":
        return {
          kind: "IfValue",
          cond: expr(node.cond),
          then: branch(node.then),
          otherwise: branch(node.otherwise!),
          type: typeOf(node),
          span,
        };
      case "When":
        return whenValue(node);
      case "Range":
        throw new Error("check lets a range stand only in a for or after in");
      case "InCheck":
        throw new Error("check lets `in ...` stand only as a condition of when (subject)");
    }
  };

  /**
   * The subject of a `when`, worked out once. A name or a literal can simply be read again;
   * anything else gets a name of its own.
   */
  const whenSubject = (node: When): { subject: IrExpr | null; temp: { name: string; value: IrExpr } | null } => {
    if (!node.subject) return { subject: null, temp: null };
    const value = expr(node.subject);
    if (["Local", "Int", "Double", "Boolean", "Char"].includes(value.kind)) return { subject: value, temp: null };
    const name = `$when${++temps}`;
    return { subject: { kind: "Local", name, type: value.type, span: value.span }, temp: { name, value } };
  };

  /** One entry's conditions as a single Boolean: `subject == a || subject == b`, or the conditions or-ed. */
  const entryCondition = (node: When, subject: IrExpr | null, conditions: Expr[]): IrExpr =>
    conditions
      .map((cond): IrExpr => {
        if (cond.kind === "InCheck") return inCheck(subject!, cond.right, cond.negated, join(subject!.span, cond.span));
        const value = expr(cond);
        if (!subject) return value;
        const deep = deepEquals(checked.types.get(node.subject!)!);
        return { kind: deep ? "Equals" : "Eq", left: subject, right: value, type: "Boolean", span: join(subject.span, cond.span) };
      })
      .reduce((left, right) => ({ kind: "Or", left, right, type: "Boolean", span: join(left.span, right.span) }));

  const whenValue = (node: When): IrExpr => {
    const { subject, temp } = whenSubject(node);
    const entries = node.entries;
    let result = branch(entries.at(-1)!.body);
    for (const entry of entries.slice(0, -1).reverse()) {
      const value: IrExpr = {
        kind: "IfValue",
        cond: entryCondition(node, subject, entry.conditions),
        then: branch(entry.body),
        otherwise: result,
        type: typeOf(node),
        // Every link of the chain reads the subject, so each spans the whole when.
        span: node.span,
      };
      result = { body: [], value };
    }
    // A when with only else still has to run the else's statements before its value.
    const value: IrExpr =
      result.body.length === 0
        ? result.value
        : {
            kind: "IfValue",
            cond: { kind: "Boolean", value: true, type: "Boolean", span: node.span },
            then: result,
            otherwise: result,
            type: typeOf(node),
            span: node.span,
          };
    if (!temp) return value;
    return { kind: "Let", name: temp.name, value: temp.value, body: value, type: typeOf(node), span: node.span };
  };

  const whenStatement = (node: When, span: Stmt["span"]): IrStmt => {
    const { subject, temp } = whenSubject(node);
    let otherwise: IrStmt[] | null = null;
    const entries = [...node.entries];
    if (entries.at(-1)?.isElse) otherwise = block(entries.pop()!.body);
    for (const entry of entries.reverse()) {
      const chained: IrStmt = { kind: "If", cond: entryCondition(node, subject, entry.conditions), then: block(entry.body), otherwise, span };
      otherwise = [chained];
    }
    const body = [...(temp ? [{ kind: "Declare", name: temp.name, mutable: false, type: temp.value.type, value: temp.value, span: temp.value.span } as IrStmt] : []), ...(otherwise ?? [])];
    return body.length === 1 && !temp ? body[0]! : { kind: "Block", body, span };
  };

  const block = (node: Block): IrStmt[] => node.body.map(statement);

  /** A name or a literal can be read twice; anything else is worked out once into a name of its own. */
  const once = (value: IrExpr, setup: IrStmt[]): IrExpr => {
    if (["Local", "Int", "Double", "Boolean", "Char"].includes(value.kind)) return value;
    const name = `$t${++temps}`;
    setup.push({ kind: "Declare", name, mutable: false, type: value.type, value, span: value.span });
    return { kind: "Local", name, type: value.type, span: value.span };
  };

  /** `obj.p = v`, `p += v` on `this`, with the object worked out once for `+=`. */
  const assignField = (node: Assign, field: string, type: TypeName): IrStmt => {
    const target = node.target;
    const objectOf = (): IrExpr =>
      target.kind === "Member" ? expr(target.object) : { kind: "This", type: "", span: target.span };
    if (node.op === "=") return { kind: "SetField", object: objectOf(), field, value: expr(node.value), span: node.span };
    const setup: IrStmt[] = [];
    const object = target.kind === "Member" ? once(objectOf(), setup) : objectOf();
    const current: IrExpr = { kind: "GetField", object, field, type, span: target.span };
    const combined = arithmetic(node.op[0]!, current, expr(node.value), type, join(target.span, node.value.span));
    const set: IrStmt = { kind: "SetField", object, field, value: combined, span: node.span };
    return setup.length === 0 ? set : { kind: "Block", body: [...setup, set], span: node.span };
  };

  /** `xs[i] = v`, and `xs[i] += v` as `xs[i] = xs[i] + v` with xs and i worked out once. */
  const assignIndex = (node: Assign & { target: Index }): IrStmt => {
    const target = node.target;
    if (node.op === "=") {
      const of = ofWhat(target.object) === "map" ? "map" : "list";
      return { kind: "SetIndex", object: expr(target.object), index: expr(target.index), value: expr(node.value), of, span: node.span };
    }
    const setup: IrStmt[] = [];
    const object = once(expr(target.object), setup);
    const index = once(expr(target.index), setup);
    const element = typeOf(target);
    const current: IrExpr = { kind: "GetIndex", object, index, of: "list", type: element, span: target.span };
    const combined = arithmetic(node.op[0]!, current, expr(node.value), element, join(target.span, node.value.span));
    const set: IrStmt = { kind: "SetIndex", object, index, value: combined, of: "list", span: node.span };
    return setup.length === 0 ? set : { kind: "Block", body: [...setup, set], span: node.span };
  };

  const statement = (node: Stmt): IrStmt => {
    switch (node.kind) {
      case "VarDecl": {
        const variable = checked.variables.get(node)!;
        return { kind: "Declare", name: variable.name, mutable: node.mutable, type: typeName(variable.type), value: expr(node.init), span: node.span };
      }
      case "Assign": {
        if (node.target.kind === "Index") return assignIndex(node as Assign & { target: Index });
        const prop = checked.fields.get(node);
        if (prop) return assignField(node, prop.field, typeName(prop.type!));
        const variable = checked.variables.get(node)!;
        if (node.op === "=") return { kind: "Assign", name: variable.name, value: expr(node.value), span: node.span };
        // x += y is x = x + y, with the operation the checker settled.
        const current: IrExpr = { kind: "Local", name: variable.name, type: typeName(variable.type), span: node.target.span };
        const combined = arithmetic(node.op[0]!, current, expr(node.value), typeName(variable.type), join(node.target.span, node.value.span));
        return { kind: "Assign", name: variable.name, value: combined, span: node.span };
      }
      case "ExprStmt":
        if (node.expr.kind === "When") return whenStatement(node.expr, node.span);
        if (node.expr.kind === "If") {
          const { cond, then, otherwise } = node.expr;
          return { kind: "If", cond: expr(cond), then: block(then), otherwise: otherwise ? block(otherwise) : null, span: node.span };
        }
        return { kind: "Eval", expr: expr(node.expr), span: node.span };
      case "While":
        return { kind: "While", cond: expr(node.cond), body: block(node.body), span: node.span };
      case "For": {
        const range = node.range;
        const name = checked.variables.get(node)!.name;
        if (range.kind === "Member" && checked.members.get(range)?.name === "indices") {
          // for (i in xs.indices) is for (i in 0 until xs.size), with the size read once.
          const size: IrExpr = { kind: "Method", of: "list", name: "size", receiver: expr(range.object), args: [], type: "Int", span: range.span };
          const start: IrExpr = { kind: "Int", value: 0, type: "Int", span: range.span };
          return { kind: "ForRange", name, direction: "upUntil", start, end: size, step: null, body: block(node.body), span: node.span };
        }
        if (range.kind !== "Range") {
          const of = ofWhat(range);
          if (of === "map" || of === "pq") throw new Error("check does not let a for go over a map or a PriorityQueue");
          return { kind: "ForEach", name, over: expr(range), of, body: block(node.body), span: node.span };
        }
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
      case "FunDecl":
        return {
          kind: "Function",
          name: node.name.text,
          params: node.params.map((param) => param.name.text),
          paramTypes: checked.funs.get(node)!.params.map((param) => typeName(param.type)),
          body: block(node.body!),
          span: node.span,
        };
      case "ClassDecl":
        return classDecl(node);
      case "Return":
        return { kind: "Return", value: node.value ? expr(node.value) : null, span: node.span };
      case "Import":
        // PriorityQueue is part of the runtime; the import only lets check see it.
        return { kind: "Block", body: [], span: node.span };
    }
  };

  const classDecl = (node: ClassDecl): IrClass => {
    const info = checked.classes.get(node)!;
    const fields: IrClass["fields"] = [];
    for (const param of node.params) {
      if (!param.property) continue;
      const prop = info.props.get(param.name.text)!;
      const type = typeName(prop.type!);
      fields.push({ field: prop.field, name: prop.name, type, value: { kind: "Local", name: param.name.text, type, span: param.name.span }, span: param.span });
    }
    for (const member of node.members) {
      if (member.kind !== "VarDecl") continue;
      const prop = info.props.get(member.name.text)!;
      fields.push({ field: prop.field, name: prop.name, type: typeName(prop.type!), value: expr(member.init), span: member.span });
    }
    // An abstract method has no body; the object's own class gives it one.
    const methods = node.members
      .filter((member) => member.kind === "FunDecl" && member.body)
      .map((member) => {
        const method = info.methods.get(member.name.text)!;
        return {
          js: method.js,
          label: `${info.name}.${method.name}`,
          params: method.params.map((p) => p.name),
          paramTypes: method.params.map((p) => typeName(p.type)),
          body: block(method.decl.body!),
          span: member.span,
        };
      });
    const parentCall = node.supers.find((sup) => sup.args !== null);
    return {
      kind: "Class",
      name: info.name,
      parent: info.parent?.name ?? null,
      typeParams: info.typeParams,
      parentType: info.parent ? typeName(classType(info.parent, info.parentArgs)) : null,
      structure: inStructure(node.span.file) ? info.name : null,
      params: node.params.map((param) => param.name.text),
      superArgs: parentCall ? parentCall.args!.map(expr) : [],
      fields,
      methods,
      span: node.span,
    };
  };

  if (checked.entry) {
    // Classes first, parents before children, as JavaScript needs; then the functions.
    // Interfaces only check; they leave nothing to run.
    const classes = checked.classOrder.filter((decl) => !decl.isInterface).map(classDecl);
    const funs = program.body.filter((stmt) => stmt.kind === "FunDecl").map(statement);
    return { kind: "Program", body: [...classes, ...funs], entry: "main", span: program.span };
  }
  // A script's 마중 structures (classes) come first, then its statements.
  const classes = checked.classOrder.map(classDecl);
  const statements = program.body.filter((stmt) => !checked.classOrder.includes(stmt as ClassDecl)).map(statement);
  return { kind: "Program", body: [...classes, ...statements], entry: null, span: program.span };
}

export function formatIr(program: IrProgram): string {
  return formatTree(program);
}
