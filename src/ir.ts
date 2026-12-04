import type { Span } from "./span.ts";

// IR: the checked program, with every operation settled (Int or Double, adding or joining text)
// and every expression carrying its Kotlin type name. Codegen only has to write it out.

/** A Kotlin type as Kotlin writes it: `Int`, `MutableList<Int>`. The runtime prints values by it. */
export type TypeName = string;

/** `entry`: the function the program starts at (`main` from level 5), or null for a script. */
export type IrProgram = { kind: "Program"; body: IrStmt[]; entry: string | null; span: Span };

/** A class: its constructor sets the fields in order, after the parent's constructor. */
export type IrClass = {
  kind: "Class";
  name: string;
  parent: string | null;
  /**
   * For the step view: the class's own `<T>`s, its parent with the parent's type arguments
   * (`Stack<Int>`), and the 마중 structure it is, if it is one (DESIGN 13절).
   */
  typeParams: string[];
  parentType: TypeName | null;
  structure: string | null;
  params: string[];
  superArgs: IrExpr[];
  /** `name` and `type` are the Kotlin property's, for the step view. */
  fields: { field: string; name: string; type: TypeName; value: IrExpr; span: Span }[];
  methods: { js: string; label: string; params: string[]; paramTypes: TypeName[]; body: IrStmt[]; span: Span }[];
  span: Span;
};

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
  /** `for (x in list)`, `for (c in text)`, `for (k in m.keys)`, or over a Collection of any of them. */
  | { kind: "ForEach"; name: string; over: IrExpr; of: "list" | "string" | "set" | "coll"; body: IrStmt[]; span: Span }
  /** `xs[i] = v` or `m[k] = v`. */
  | { kind: "SetIndex"; object: IrExpr; index: IrExpr; value: IrExpr; of: "list" | "map"; span: Span }
  | { kind: "Break" | "Continue"; span: Span }
  /** Statements in a scope of their own, such as a `when` together with the subject it worked out first. */
  | { kind: "Block"; body: IrStmt[]; span: Span }
  | { kind: "Function"; name: string; params: string[]; paramTypes: TypeName[]; body: IrStmt[]; span: Span }
  | IrClass
  | { kind: "SetField"; object: IrExpr; field: string; value: IrExpr; span: Span }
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
  /** `==` between collections, which compares what they hold. */
  | { kind: "Equals" | "NotEquals"; left: IrExpr; right: IrExpr; type: "Boolean"; span: Span }
  | { kind: "And" | "Or"; left: IrExpr; right: IrExpr; type: "Boolean"; span: Span }
  | { kind: "Not"; operand: IrExpr; type: "Boolean"; span: Span }
  | { kind: "IfValue"; cond: IrExpr; then: IrBranch; otherwise: IrBranch; type: TypeName; span: Span }
  /** Text joined from parts. A part that is not a String is turned into text the way Kotlin prints it. */
  | { kind: "Concat"; parts: ConcatPart[]; type: "String"; span: Span }
  | { kind: "CallBuiltin"; name: "println" | "print"; args: IrExpr[]; type: TypeName; span: Span }
  | { kind: "CallFunction"; name: string; args: IrExpr[]; type: TypeName; span: Span }
  | { kind: "This"; type: TypeName; span: Span }
  | { kind: "GetField"; object: IrExpr; field: string; type: TypeName; span: Span }
  | { kind: "CallMethod"; receiver: IrExpr; method: string; args: IrExpr[]; type: TypeName; span: Span }
  /** `super.method(...)`: the parent's method, whatever the object's own class overrides. */
  | { kind: "CallSuper"; method: string; args: IrExpr[]; type: TypeName; span: Span }
  | { kind: "New"; className: string; args: IrExpr[]; type: TypeName; span: Span }
  /** listOf, mutableListOf and ArrayDeque() all make the runtime's one list. */
  | { kind: "NewList"; items: IrExpr[]; type: TypeName; span: Span }
  /** mutableSetOf(...): a set that keeps the order things went in. */
  | { kind: "NewSet"; items: IrExpr[]; type: TypeName; span: Span }
  /** mutableMapOf(): an empty map that keeps the order keys went in. */
  | { kind: "NewMap"; type: TypeName; span: Span }
  /** `x in xs`: `contains` of a list, set or Collection, `containsKey` of a map. */
  | { kind: "In"; element: IrExpr; container: IrExpr; of: Owner; type: "Boolean"; span: Span }
  | { kind: "MaxOf" | "MinOf"; left: IrExpr; right: IrExpr; type: TypeName; span: Span }
  | { kind: "GetIndex"; object: IrExpr; index: IrExpr; of: "list" | "string" | "map"; type: TypeName; span: Span }
  | { kind: "Null"; type: TypeName; span: Span }
  /** A platform value (`E!`) used where it must not be null: null is a NullPointerException. */
  /** `from`: what was empty, for the message: PriorityQueue (poll, peek) or 마중 Heap (pop, top). */
  | { kind: "NotNull"; value: IrExpr; from: "PriorityQueue" | "Heap"; type: TypeName; span: Span }
  /** `{ x -> ... }`: statements, then the value it gives back (null for none). */
  | { kind: "Lambda"; params: string[]; paramTypes: TypeName[]; body: IrStmt[]; result: IrExpr | null; type: TypeName; span: Span }
  /** A standard function the runtime gives: repeat, compareBy, PriorityQueue(). */
  | { kind: "Std"; name: "repeat" | "compareBy" | "priorityQueue"; args: IrExpr[]; type: TypeName; span: Span }
  /** A member of a standard type, property or method: `list.size`, `deque.removeFirst()`. */
  | { kind: "Method"; of: Owner; name: string; receiver: IrExpr; args: IrExpr[]; type: TypeName; span: Span }
  /** `body` with `name` standing for `value`, worked out once (the subject of a value `when`). */
  | { kind: "Let"; name: string; value: IrExpr; body: IrExpr; type: TypeName; span: Span };

/** Which runtime value a standard member works on; `coll` is a Collection, which may be any of the others. */
export type Owner = "list" | "string" | "set" | "map" | "coll" | "pq";

export type ConcatPart = { kind: "Text"; value: string; span: Span } | { kind: "Value"; value: IrExpr; span: Span };
