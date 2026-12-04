import type { Assign, Block, Call, ClassDecl, Expr, For, FunDecl, Ident, If, Index, Lambda, Modifiers, Program, Range, Stmt, TypeRef, VarDecl, When } from "./ast.ts";
import { MajungError } from "./errors.ts";
import { inStructure, type Span } from "./span.ts";
import { apiLevel, featureLevel, HIGHEST_LEVEL, KOTLIN_COLLECTIONS, kotlinCollection, levelDef, type Feature } from "./levels.ts";
import {
  BUILTIN_FUNCTIONS,
  COLLECTION_MAKERS,
  COLLECTIONS,
  commonType,
  DOUBLE,
  INT,
  INT_RANGE,
  NUMBER_PAIRS,
  collection,
  findMember,
  isCollection,
  isCollectionName,
  isNumber,
  isOrdered,
  isSubtype,
  MEMBERS,
  sameType,
  STRING,
  typeNamed,
  typeNameKo,
  BOOLEAN,
  CHAR,
  UNIT,
  asSupertype,
  bindingsOf,
  canBeNull,
  mustCheckNull,
  nonNull,
  nullable,
  NULL,
  classType,
  hasElems,
  isGenericStandardName,
  isMap,
  isMapName,
  isSet,
  isSetName,
  mapOf,
  substitute,
  typeName,
  type ClassShape,
  type ClassType,
  type Member,
  type Type,
} from "./types.ts";

/** A variable as the checker knows it. */
export type Variable = { name: string; type: Type; mutable: boolean; span: Span; loop?: true; param?: true };

/** A function the program declares. `typeParams` are its own `<T>`. */
/** `optional`: a constructor parameter with a default, which a call may leave out (D-118). */
export type ParamInfo = { name: string; type: Type; optional?: boolean };
export type FunInfo = { name: string; typeParams: string[]; params: ParamInfo[]; returns: Type; span: Span };

export type Visibility = "public" | "private" | "protected";

/** A property of a class. `field` is its name in the generated JavaScript (D-22). */
export type PropInfo = {
  name: string;
  /** Null until the initializer has been checked, for a property written without its type. */
  type: Type | null;
  mutable: boolean;
  visibility: Visibility;
  owner: ClassInfo;
  field: string;
  span: Span;
};

/** A method of a class. `js` is its name in the generated JavaScript. */
export type MethodInfo = FunInfo & {
  owner: ClassInfo;
  visibility: Visibility;
  open: boolean;
  override: boolean;
  /** Without a body: in an interface, or `abstract fun`. */
  abstract: boolean;
  js: string;
  decl: FunDecl;
  /** A 마중 structure's method that returns what a Java method gives, unchecked (Heap's pop, top; D-120). */
  unchecked?: boolean;
};

/** A class or an interface the program declares. */
export type ClassInfo = ClassShape & {
  name: string;
  decl: ClassDecl;
  open: boolean;
  /** An abstract class or an interface: it cannot be made with `Name()`. */
  abstract: boolean;
  parent: ClassInfo | null;
  params: ParamInfo[];
  props: Map<string, PropInfo>;
  methods: Map<string, MethodInfo>;
  /** The type the class has inside itself: `Box<T>`. */
  type: ClassType;
  /** It or a parent declares toString, so it can be printed (D-29). */
  printable: boolean;
};

/** How a call reaches a method: on `this` without writing it, on an object, or on `super`. */
export type MethodCall = { method: MethodInfo; via: "this" | "object" | "super" };

/** Names JavaScript gives every object; a Kotlin method of the same name gets a `$` (toString is meant to match). */
const OBJECT_NAMES = new Set(["constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "valueOf", "__proto__"]);

/** What check found out, for lowering: the type of every expression and the variable behind every name. */
export type CheckResult = {
  level: number;
  types: Map<Expr, Type>;
  variables: Map<Expr | VarDecl | Assign | For, Variable>;
  /** The function a call calls; a call that is not here calls the standard library. */
  calls: Map<Call, FunInfo>;
  /** The standard member behind `x.name` and `x.name(...)`. */
  members: Map<Expr, Member>;
  /** The class property behind a name (on `this`), `x.name`, or the target of an assignment. */
  fields: Map<Expr | Assign, PropInfo>;
  methods: Map<Call, MethodCall>;
  /** Calls that make an object: `Student("민지", 80)`. */
  constructs: Map<Call, ClassInfo>;
  classes: Map<ClassDecl, ClassInfo>;
  /** Classes with every parent before its children, the order JavaScript needs them in. */
  classOrder: ClassDecl[];
  /** The program starts at `fun main()` (level 5 and up). */
  entry: boolean;
  /**
   * Values of a platform type (`E!`, from PriorityQueue.poll) used where Kotlin needs them not to be
   * null: there a null is a NullPointerException.
   */
  nullChecks: Set<Expr>;
  /** The parameters of each lambda, `it` included. */
  lambdas: Map<Lambda, Variable[]>;
  /** What each function declared at the top was checked as. */
  funs: Map<FunDecl, FunInfo>;
};

type Facts = Set<Variable>;
const NO_FACTS = { t: [] as Variable[], f: [] as Variable[] };

/**
 * Checks that the program uses only what its level opens (level check) and follows
 * Kotlin's typing rules (type check) (D-18).
 */
/** `return items.poll()`: a method whose one statement returns what a Java method gives (Heap.kt). */
function returnsJavaValue(decl: FunDecl): boolean {
  const only = decl.body?.body.length === 1 ? decl.body.body[0] : undefined;
  const value = only?.kind === "Return" ? only.value : null;
  return value?.kind === "Call" && value.callee.kind === "Member" && ["poll", "peek"].includes(value.callee.name.text);
}

/** Kotlin's types that are kept unboxed, so a null cannot stay in them. */
const PRIMITIVES = new Set(["Int", "Double", "Boolean", "Char"]);

/** `collections`: let Kotlin's collections in, as the semantics examples need (D-122). */
export function check(program: Program, level: number, options: { collections?: boolean } = {}): CheckResult {
  return new Checker(level, options.collections ?? false).program(program);
}

class Checker {
  private readonly result: CheckResult;
  private readonly scopes: Map<string, Variable>[] = [new Map()];
  /** Loops around the statement being checked, counted from the nearest value `if`. */
  private loops = 0;
  /** Set while checking what a `for` goes over, the one place `list.indices` may stand. */
  private rangeAllowed = false;
  /** Inside a branch of an `if` or `when` that gives a value, where a jump cannot leave the branch. */
  private inValueIf = false;
  private readonly functions = new Map<string, FunInfo>();
  /** Functions declared further down, so a call before its declaration gets a helpful error. */
  private readonly declaredLater = new Set<string>();
  /** The function whose body is being checked, and the program's own variables it cannot see. */
  private current: { fun: FunInfo; outside: Map<string, Variable>[] } | null = null;
  private readonly classes = new Map<string, ClassInfo>();
  /** The class whose initializers or methods are being checked; its members can be used without `this.`. */
  private cls: ClassInfo | null = null;
  /** While a class's initializers are checked, its own properties made so far. */
  private initialized: Set<string> | null = null;
  /** While the values for the parent's constructor are checked, when the object does not exist yet. */
  private inSuperArgs = false;
  /** Type parameters in scope, innermost last. */
  private readonly typeScope: { owner: string; names: Set<string> }[] = [];
  /**
   * Type parameters used as a set's element or a map's key (`Table.K`, `fun:f.T`), and each place
   * one gets a type (D-103). What it gets must be a key type, checked once everything is known.
   */
  private readonly keyed = new Set<string>();
  private readonly bound: { param: string; type: Type; from: string | null; span: Span }[] = [];
  /** Local variables of a nullable type known not to be null here: Kotlin's smart cast. */
  private facts: Facts = new Set();
  /** Variables a stored lambda (compareBy) changes: their null checks cannot be trusted. */
  private readonly unstable = new Set<Variable>();
  /** Lambdas around the code being checked, each with the variables declared inside it. */
  private readonly lambdaStack: Set<Variable>[] = [];
  /** `import java.util.PriorityQueue` is at the top of the file. */
  private imported = false;

  constructor(
    private readonly level: number,
    private readonly collections: boolean,
  ) {
    this.result = {
      level,
      types: new Map(),
      variables: new Map(),
      calls: new Map(),
      members: new Map(),
      fields: new Map(),
      methods: new Map(),
      constructs: new Map(),
      classes: new Map(),
      classOrder: [],
      entry: false,
      nullChecks: new Set(),
      lambdas: new Map(),
      funs: new Map(),
    };
  }

  /** `kotlin`: what kotlinc says about the same code, only where tests/error-catalog pins it (D-101). */
  private fail(span: Span, code: string, detail: string, kotlin?: string): never {
    throw new MajungError("check", span, code, detail, kotlin);
  }

  /** Level check: the feature must be open at this file's level. */
  /** Whether this file's level has learned a feature, so a message may speak of it. */
  private knows(feature: Feature): boolean {
    return featureLevel(feature) <= this.level;
  }

  /**
   * The level code at `span` is checked at: the file's, except in a 마중 structure's own source,
   * which no level limits (D-109); a learner meets a structure at the level that opens its name.
   */
  private levelAt(span: Span): number {
    return inStructure(span.file) ? HIGHEST_LEVEL : this.level;
  }

  private need(feature: Feature, span: Span, what: string): void {
    const opens = featureLevel(feature);
    if (opens > this.levelAt(span)) {
      this.fail(span, "M-LEVEL-003", `${what}은(는) 레벨 ${opens}에서 배워요. 이 파일은 레벨 ${this.level}이에요.`);
    }
  }

  program(program: Program): CheckResult {
    if (!levelDef(this.level).script) return this.declarations(program);
    // A script (levels 1-4) may use 마중 structures: their classes come first, checked as in a .kt file.
    const structures = program.body.filter((stmt): stmt is ClassDecl => stmt.kind === "ClassDecl" && inStructure(stmt.span.file));
    const statements = program.body.filter((stmt) => !structures.includes(stmt as ClassDecl));
    const order = this.classesUp(structures);
    for (const decl of order) this.overrides(this.result.classes.get(decl)!);
    this.classBodies(order);
    for (const stmt of statements) if (stmt.kind === "FunDecl") this.declaredLater.add(stmt.name.text);
    for (const stmt of statements) this.statement(stmt);
    return this.result;
  }

  /**
   * A .kt file (level 5 and up): only classes and functions at the top, in any order, starting at
   * `fun main()`. Names first, then parents and signatures, then property initializers, then bodies.
   */
  private declarations(program: Program): CheckResult {
    const classes: ClassDecl[] = [];
    const funs: FunDecl[] = [];
    for (const stmt of program.body) {
      if (stmt.kind === "ClassDecl") classes.push(stmt);
      else if (stmt.kind === "FunDecl") funs.push(stmt);
      else if (stmt.kind === "Import") this.importStmt(stmt);
      else this.fail(stmt.span, "M-STMT-005", "레벨 5부터는 문장을 fun main() { } 안에 써요. 파일 맨 바깥에는 함수와 클래스만 둬요.");
    }
    const order = this.classesUp(classes);
    const funInfos = funs.map((decl) => {
      this.noModifiers(decl.modifiers);
      const fun = this.funSignature(decl);
      if (this.functions.has(fun.name) || this.classes.has(fun.name) || Object.hasOwn(BUILTIN_FUNCTIONS, fun.name)) {
        this.fail(decl.name.span, "M-NAME-002", `${fun.name}이라는 함수는 이미 있어요. 다른 이름을 써 주세요.`);
      }
      if (!decl.body) this.fail(decl.name.span, "M-ABSTRACT-004", `${fun.name}에 { } 몸통이 없어요.`);
      this.functions.set(fun.name, fun);
      this.result.funs.set(decl, fun);
      return fun;
    });
    for (const decl of order) this.overrides(this.result.classes.get(decl)!);

    const main = this.functions.get("main");
    if (!main) {
      this.fail(program.span, "M-FUN-005", "레벨 5부터는 fun main() { ... }에서 프로그램이 시작해요. main 함수를 만들어 주세요.");
    }
    this.need("main", main.span, "fun main()");
    if (main.params.length > 0 || main.returns.kind !== "Unit" || main.typeParams.length > 0) {
      this.fail(main.span, "M-FUN-006", "main은 매개변수와 반환 타입 없이 fun main() { ... }처럼 만들어요.");
    }
    this.result.entry = true;

    this.classBodies(order);
    funs.forEach((decl, index) => this.funBody(decl, funInfos[index]!, null));
    this.checkKeyed();
    return this.result;
  }

  /** Classes by name, then their parents, then their signatures; parents come before children. */
  private classesUp(classes: ClassDecl[]): ClassDecl[] {
    for (const decl of classes) this.registerClass(decl);
    for (const decl of classes) this.resolveSupers(decl);
    const order = this.inheritanceOrder(classes);
    this.result.classOrder = order;
    for (const decl of order) this.classSignatures(this.result.classes.get(decl)!);
    return order;
  }

  /** Property initializers, then method bodies. */
  private classBodies(order: ClassDecl[]): void {
    for (const decl of order) this.initializers(this.result.classes.get(decl)!);
    for (const decl of order) {
      const info = this.result.classes.get(decl)!;
      for (const method of info.methods.values()) if (method.decl.body) this.funBody(method.decl, method, info);
    }
  }

  /** A 마중 structure opens at its level (D-115), except to the structures' own sources. */
  private structureOpen(info: ClassInfo, span: Span): void {
    if (inStructure(info.decl.span.file) && !inStructure(span.file)) this.apiOpen(info.name, span, info.name);
  }

  private importStmt(stmt: Extract<Stmt, { kind: "Import" }>): void {
    this.need("import", stmt.span, "import");
    if (stmt.path.map((part) => part.text).join(".") !== "java.util.PriorityQueue") {
      this.fail(stmt.span, "M-IMPORT-001", "마중에서는 import java.util.PriorityQueue 하나만 가져와요.");
    }
    if (this.imported) this.fail(stmt.span, "M-IMPORT-001", "같은 import를 두 번 썼어요.");
    this.imported = true;
  }

  private noModifiers(mods: Modifiers): void {
    if (mods.span) this.fail(mods.span, "M-MOD-001", "private, open 같은 말은 클래스와 클래스 안의 프로퍼티, 메서드에만 붙여요.");
  }

  private visibility(mods: Modifiers): Visibility {
    if (mods.visibility === "private") this.need("private", mods.span!, "private");
    if (mods.visibility === "protected") this.need("protected", mods.span!, "protected");
    return mods.visibility ?? "public";
  }

  /** Type parameters (`T`) of `owner` (a class, or `fun:name`) that type names inside `run` may use. */
  private withTypeParams<R>(names: string[], owner: string, run: () => R): R {
    this.typeScope.push({ owner, names: new Set(names) });
    try {
      return run();
    } finally {
      this.typeScope.pop();
    }
  }

  private typeParamNames(params: Ident[], owner: string): string[] {
    if (params.length > 0) this.need("generics", params[0]!.span, "<T>");
    const names: string[] = [];
    for (const param of params) {
      if (names.includes(param.text)) this.fail(param.span, "M-NAME-002", `${owner}에 타입 매개변수 ${param.text}이(가) 두 번 있어요.`);
      names.push(param.text);
    }
    return names;
  }

  private registerClass(decl: ClassDecl): void {
    this.need(decl.isInterface ? "interface" : "class", decl.span, decl.isInterface ? "interface" : "class");
    const name = decl.name.text;
    const mods = decl.modifiers;
    if (mods.visibility) this.fail(mods.span!, "M-MOD-001", "클래스에는 private, protected를 붙이지 않아요.");
    if (mods.override) this.fail(mods.span!, "M-MOD-001", "클래스에는 override를 붙이지 않아요.");
    if (decl.isInterface && (mods.open || mods.abstract)) this.fail(mods.span!, "M-MOD-001", "인터페이스에는 open이나 abstract를 붙이지 않아요. 원래 그래요.");
    if (mods.abstract) this.need("abstract", mods.span!, "abstract");
    if (mods.open) this.need("open", mods.span!, "open");
    const taken =
      this.classes.has(name) || typeNamed(name) || isGenericStandardName(name) || Object.hasOwn(BUILTIN_FUNCTIONS, name) ||
      Object.hasOwn(COLLECTION_MAKERS, name) || NUMBER_PAIRS.has(name) || name === "Unit" || name === "Collection";
    if (taken) this.fail(decl.name.span, "M-NAME-002", `${name}이라는 이름은 이미 있어요. ${decl.isInterface ? "인터페이스" : "클래스"}에 다른 이름을 써 주세요.`);
    const typeParams = this.typeParamNames(decl.typeParams, name);
    const info = {
      name,
      decl,
      isInterface: decl.isInterface,
      typeParams,
      parent: null,
      parentArgs: [],
      interfaces: [],
      open: mods.open || mods.abstract || decl.isInterface,
      abstract: mods.abstract || decl.isInterface,
      params: [],
      props: new Map(),
      methods: new Map(),
      printable: false,
    } as unknown as ClassInfo;
    info.type = classType(info, typeParams.map((param): Type => ({ kind: "TypeParam", name: param })));
    this.classes.set(name, info);
    this.result.classes.set(decl, info);
  }

  /** The parent class (with `( )`) and the interfaces (without) after `:`. */
  private resolveSupers(decl: ClassDecl): void {
    const info = this.result.classes.get(decl)!;
    this.withTypeParams(info.typeParams, info.name, () => {
      for (const sup of decl.supers) {
        const name = sup.name.text;
        const target = this.classes.get(name);
        if (!target) {
          if (typeNamed(name) || isGenericStandardName(name)) {
            this.fail(sup.name.span, "M-OVERRIDE-009", `${name} 같은 기본 타입은 상속할 수 없어요. 상속하지 말고 안에 품어(컴포지션) 써 보세요.`);
          }
          this.fail(sup.name.span, "M-NAME-001", `${name}이라는 클래스나 인터페이스를 찾을 수 없어요. 철자가 맞는지 확인해 보세요.`);
        }
        this.structureOpen(target, sup.name.span);
        // A 마중 structure's template, `class SumStack : Stack<Int>()`, comes before generics (D-115).
        const structure = inStructure(target.decl.span.file);
        if (sup.typeArgs.length > 0) this.need(structure ? "typeArgs" : "generics", sup.span, structure ? "< > 안에 타입을 쓰는 것" : "<T>");
        const args = sup.typeArgs.map((arg) => this.typeRef(arg));
        args.forEach((arg, i) => this.bind(`${name}.${target.typeParams[i]}`, arg, sup.span));
        if (args.length !== target.typeParams.length) {
          this.fail(sup.name.span, "M-TYPE-003", `${name}에는 < > 안에 타입을 ${target.typeParams.length}개 적어요.`);
        }
        if (target.isInterface) {
          if (sup.args !== null) this.fail(sup.span, "M-OVERRIDE-012", `${name}은(는) 인터페이스라 이름 뒤에 ( )를 붙이지 않아요.`);
          if (info.interfaces.some((each) => each.shape === target)) this.fail(sup.name.span, "M-NAME-002", `${name}을(를) 두 번 적었어요.`);
          info.interfaces.push({ shape: target, args });
          continue;
        }
        if (info.isInterface) this.fail(sup.name.span, "M-OVERRIDE-013", "인터페이스는 클래스를 상속할 수 없어요. 다른 인터페이스만 이어받아요.");
        this.need("open", sup.span, "상속");
        if (sup.args === null) this.fail(sup.name.span, "M-OVERRIDE-011", `부모 클래스 이름 뒤에 ( )를 붙여요. 예: : ${name}()`);
        if (info.parent) this.fail(sup.name.span, "M-OVERRIDE-010", "부모 클래스는 하나만 둘 수 있어요. 여러 개를 이어받으려면 인터페이스를 써요.");
        if (!target.open) {
          this.fail(sup.name.span, "M-OVERRIDE-006", `${name}은(는) 상속이 막혀 있어요. 부모 클래스에 open을 붙여 open class ${name}처럼 만들어요.`, "this type is final, so it cannot be extended.");
        }
        info.parent = target;
        info.parentArgs = args;
      }
    });
  }

  /** Parents and interfaces before the classes that use them; a class that is its own ancestor is an error. */
  private inheritanceOrder(classes: ClassDecl[]): ClassDecl[] {
    const order: ClassDecl[] = [];
    const state = new Map<ClassInfo, "visiting" | "done">();
    const visit = (info: ClassInfo) => {
      if (state.get(info) === "done") return;
      if (state.get(info) === "visiting") {
        this.fail(info.decl.name.span, "M-OVERRIDE-008", "클래스들이 서로를 부모로 삼을 수 없어요.");
      }
      state.set(info, "visiting");
      if (info.parent) visit(info.parent);
      for (const each of info.interfaces) visit(each.shape as ClassInfo);
      state.set(info, "done");
      order.push(info.decl);
    };
    for (const decl of classes) visit(this.result.classes.get(decl)!);
    return order;
  }

  /** The class, its parents, then every interface any of them takes, nearest first. */
  private ancestors(info: ClassInfo): ClassInfo[] {
    const found: ClassInfo[] = [];
    for (let c: ClassInfo | null = info; c; c = c.parent) found.push(c);
    for (let i = 0; i < found.length; i++) {
      for (const each of found[i]!.interfaces) if (!found.includes(each.shape as ClassInfo)) found.push(each.shape as ClassInfo);
    }
    return found;
  }

  /** A visible property or method on `info` or its ancestors, seen from inside `from` (null: outside every class). */
  private findMemberOf<K extends "props" | "methods">(
    info: ClassInfo,
    which: K,
    name: string,
    from: ClassInfo | null,
  ): { found: ClassInfo[K] extends Map<string, infer V> ? V : never; hidden: null } | { found: null; hidden: PropInfo | MethodInfo | null } {
    let hidden: PropInfo | MethodInfo | null = null;
    for (const c of this.ancestors(info)) {
      const member = c[which].get(name) as PropInfo | MethodInfo | undefined;
      if (!member) continue;
      if (this.canSee(member, from)) return { found: member as never, hidden: null };
      hidden ??= member;
    }
    return { found: null, hidden };
  }

  private canSee(member: PropInfo | MethodInfo, from: ClassInfo | null): boolean {
    if (member.visibility === "public") return true;
    if (member.visibility === "private") return from === member.owner;
    for (let c = from; c; c = c.parent) if (c === member.owner) return true;
    return false;
  }

  private hiddenFail(member: PropInfo | MethodInfo, span: Span): never {
    const word = member.visibility === "private" ? `private이라 ${member.owner.name} 밖에서는` : `protected라 ${member.owner.name}과(와) 그 자식 클래스 밖에서는`;
    return this.fail(span, "M-ACCESS-001", `${member.name}은(는) ${word} 쓸 수 없어요.`);
  }

  private fieldName(owner: ClassInfo, name: string, visibility: Visibility): string {
    return visibility === "private" ? `$${owner.name}$${name}` : `$${name}`;
  }

  /**
   * The types a member has on a receiver: `put(x: T)` of Box is `put(x: Int)` on a Box<Int>, and on
   * a Counted<Int> that is a Box<Int>.
   */
  private bindingsFor(receiver: Type, owner: ClassInfo): Map<string, Type> {
    if (receiver.kind !== "Class") return new Map();
    const seen = asSupertype(receiver, owner);
    return seen ? bindingsOf(seen) : new Map();
  }

  /** Constructor parameters, properties (with their written types), and method signatures. */
  private classSignatures(info: ClassInfo): void {
    const decl = info.decl;
    this.withTypeParams(info.typeParams, info.name, () => {
      const seenParams = new Set<string>();
      const addProp = (name: string, span: Span, type: Type | null, mutable: boolean, visibility: Visibility) => {
        if (info.props.has(name)) this.fail(span, "M-NAME-002", `${info.name}에 ${name}이라는 프로퍼티가 이미 있어요.`);
        if (info.parent) {
          const inherited = this.findMemberOf(info.parent, "props", name, info);
          if (inherited.found) {
            this.fail(span, "M-OVERRIDE-005", `부모 ${inherited.found.owner.name}에 이미 ${name}이(가) 있어요. 다른 이름을 써 주세요.`);
          }
        }
        info.props.set(name, { name, type, mutable, visibility, owner: info, field: this.fieldName(info, name, visibility), span });
      };
      for (const param of decl.params) {
        const name = param.name.text;
        if (seenParams.has(name)) this.fail(param.name.span, "M-NAME-002", `생성자 매개변수 ${name}이(가) 두 번 있어요.`);
        seenParams.add(name);
        this.notClassName(name, param.name.span);
        const type = this.typeRef(param.type);
        // A default is checked once the class's signatures are known; only `null` is written (D-118).
        if (param.fallback && param.fallback.kind !== "NullLit") {
          this.fail(param.fallback.span, "M-PARSE-015", "매개변수의 기본값은 null만 써요.");
        }
        info.params.push(param.fallback ? { name, type, optional: true } : { name, type });
        if (param.property) {
          addProp(name, param.name.span, type, param.property === "var", this.visibility(param.modifiers));
        } else if (param.modifiers.visibility) {
          this.fail(param.modifiers.span!, "M-MOD-001", `${name}에 private을 붙이려면 private val ${name}처럼 val이나 var도 써요.`);
        }
      }
      for (const member of decl.members) {
        if (member.kind === "VarDecl") {
          if (info.isInterface) this.fail(member.span, "M-INTERFACE-001", "인터페이스에는 프로퍼티를 두지 않아요. 메서드만 둬요.");
          const mods = member.modifiers;
          if (mods.open || mods.override || mods.abstract) {
            this.fail(mods.span!, "M-MOD-002", "프로퍼티에는 open, override, abstract를 붙이지 않아요. 메서드에만 붙여요.");
          }
          addProp(member.name.text, member.name.span, member.type ? this.typeRef(member.type) : null, member.mutable, this.visibility(mods));
          continue;
        }
        const mods = member.modifiers;
        let abstract = mods.abstract;
        if (info.isInterface) {
          if (mods.span) this.fail(mods.span, "M-MOD-001", "인터페이스의 메서드에는 private, open 같은 말을 붙이지 않아요.");
          if (member.body) this.fail(member.body.span, "M-INTERFACE-002", "인터페이스의 메서드에는 { } 몸통을 쓰지 않아요. 몸통은 인터페이스를 지키는 클래스가 만들어요.");
          abstract = true;
        } else {
          if (mods.abstract) this.need("abstract", mods.span!, "abstract");
          if (mods.open) this.need("open", mods.span!, "open");
          if (mods.override) this.need("override", mods.span!, "override");
          if (mods.abstract && !info.abstract) {
            this.fail(mods.span!, "M-ABSTRACT-003", `abstract 메서드는 abstract class 안에만 둬요. abstract class ${info.name}처럼 만들어요.`);
          }
          if (mods.abstract && member.body) this.fail(member.body.span, "M-ABSTRACT-005", "abstract 메서드에는 { } 몸통을 쓰지 않아요.");
          if (!mods.abstract && !member.body) {
            this.fail(member.name.span, "M-ABSTRACT-004", `${member.name.text}에 { } 몸통이 없어요. 몸통 없이 두려면 abstract fun으로 만들어요.`);
          }
        }
        if (member.typeParams.length > 0) {
          this.fail(member.typeParams[0]!.span, "M-GENERIC-001", "메서드에는 <T>를 붙이지 않아요. 클래스 이름 뒤에 붙이거나, 클래스 밖의 함수로 만들어요.");
        }
        const visibility = info.isInterface ? "public" : this.visibility(mods);
        if (mods.override && visibility === "private") this.fail(mods.span!, "M-MOD-001", "override하는 메서드에는 private을 붙이지 않아요.");
        if (abstract && visibility === "private") this.fail(mods.span!, "M-MOD-001", "abstract 메서드에는 private을 붙이지 않아요.");
        const fun = this.funSignature(member);
        if (info.methods.has(fun.name)) {
          this.fail(member.name.span, "M-NAME-002", `${info.name}에 ${fun.name}이라는 메서드가 이미 있어요. 같은 이름의 메서드는 하나만 만들어요.`);
        }
        const js = visibility === "private" ? `m$${info.name}$${fun.name}` : OBJECT_NAMES.has(fun.name) ? `${fun.name}$` : fun.name;
        info.methods.set(fun.name, {
          ...fun,
          owner: info,
          visibility,
          open: mods.open || abstract,
          override: mods.override,
          abstract,
          js,
          decl: member,
          ...(inStructure(member.span.file) && returnsJavaValue(member) ? { unchecked: true } : {}),
        });
      }
    });
  }

  /** The method a class's method of this name overrides: in a parent or an interface, nearest first. */
  private inheritedMethod(info: ClassInfo, name: string): MethodInfo | null {
    for (const c of this.ancestors(info).slice(1)) {
      const found = c.methods.get(name);
      if (found && this.canSee(found, info)) return found;
    }
    return null;
  }

  /**
   * `override` exactly where a parent or interface (or Kotlin's Any, for toString) has an open method
   * of the same shape, and a class that is not abstract makes every abstract method it takes on.
   */
  private overrides(info: ClassInfo): void {
    info.printable = info.parent?.printable ?? false;
    for (const method of info.methods.values()) {
      const inherited = this.inheritedMethod(info, method.name);
      const isToString = method.name === "toString" && method.params.length === 0;
      if (!method.override) {
        if (inherited || (isToString && !info.isInterface)) {
          this.fail(
            method.span,
            "M-OVERRIDE-001",
            !inherited
              ? "toString은 모든 클래스에 이미 있어요. 다시 정의하려면 override fun toString(): String처럼 override를 붙여요."
              : `${inherited.owner.isInterface ? "인터페이스" : "부모"} ${inherited.owner.name}에 이미 ${method.name}이(가) 있어요. 다시 정의하려면 override를 붙여요.`,
            inherited && !inherited.owner.isInterface
              ? `'${method.name}' hides member of supertype '${inherited.owner.name}' and needs an 'override' modifier.`
              : undefined,
          );
        }
        continue;
      }
      if (!inherited) {
        // An interface cannot get here with toString: its methods take no modifier, override included (M-MOD-001).
        if (isToString) {
          if (method.returns.kind !== "String") this.fail(method.span, "M-OVERRIDE-003", "toString은 String을 돌려줘야 해요. override fun toString(): String");
          info.printable = true;
          continue;
        }
        this.fail(method.span, "M-OVERRIDE-004", `부모에게 다시 정의할 ${method.name}이(가) 없어요. override를 지우거나 이름을 확인해 보세요.`);
      }
      if (!inherited.open && !inherited.override) {
        this.fail(
          method.span,
          "M-OVERRIDE-002",
          `${inherited.owner.name}의 ${method.name}은(는) 다시 정의할 수 없게 되어 있어요. 부모 메서드에 open을 붙여요.`,
          `'${method.name}' in '${inherited.owner.name}' is final and cannot be overridden.`,
        );
      }
      const bindings = this.bindingsFor(info.type, inherited.owner);
      const want = (type: Type) => substitute(type, bindings);
      const sameParams =
        inherited.params.length === method.params.length && inherited.params.every((param, i) => sameType(want(param.type), method.params[i]!.type));
      if (!sameParams || !sameType(want(inherited.returns), method.returns)) {
        this.fail(method.span, "M-OVERRIDE-003", `다시 정의하는 ${method.name}은(는) 매개변수 타입과 반환 타입이 부모의 것과 같아야 해요.`);
      }
    }
    if (info.isInterface || info.abstract) return;
    for (const c of this.ancestors(info)) {
      for (const method of c.methods.values()) {
        if (!method.abstract) continue;
        const made = this.ancestors(info).find((each) => !each.isInterface && each.methods.get(method.name) && !each.methods.get(method.name)!.abstract);
        if (!made) {
          this.fail(
            info.decl.name.span,
            "M-ABSTRACT-001",
            `${info.name}은(는) ${c.name}의 ${method.name}을(를) 만들어야 해요. override fun ${method.name}(...) { ... }을 더해 주세요.`,
            `class '${info.name}' is not abstract and does not implement abstract member '${method.name}'.`,
          );
        }
      }
    }
  }

  /** The values the parent's constructor gets, then each property's first value, from top to bottom. */
  private initializers(info: ClassInfo): void {
    if (info.isInterface) return;
    const scope = new Map<string, Variable>();
    for (const param of info.params) scope.set(param.name, { name: param.name, type: param.type, mutable: false, span: info.decl.name.span, param: true });
    const saved = { scopes: [...this.scopes], cls: this.cls, initialized: this.initialized };
    this.scopes.length = 0;
    this.scopes.push(scope);
    this.cls = info;
    this.initialized = new Set(info.decl.params.filter((param) => param.property).map((param) => param.name.text));
    this.typeScope.push({ owner: info.name, names: new Set(info.typeParams) });
    try {
      const parentCall = info.decl.supers.find((sup) => sup.args !== null);
      if (parentCall && info.parent) {
        const bindings = bindingsOf(classType(info.parent, info.parentArgs));
        const params = info.parent.params.map((param) => ({ name: param.name, type: substitute(param.type, bindings) }));
        this.inSuperArgs = true;
        try {
          this.checkArgs(parentCall.args!, params, info.parent.name, parentCall.span);
        } finally {
          this.inSuperArgs = false;
        }
      }
      for (const member of info.decl.members) {
        if (member.kind !== "VarDecl") continue;
        const prop = info.props.get(member.name.text)!;
        const type = this.expr(member.init, prop.type ?? undefined);
        if (prop.type) this.assignable(prop.type, type, member.init.span, prop.name, member.init, member.type ? "decl" : "unbox");
        else {
          this.printableOrValue(type, member.init.span);
          prop.type = type;
        }
        this.initialized.add(prop.name);
      }
    } finally {
      this.typeScope.pop();
      this.scopes.length = 0;
      this.scopes.push(...saved.scopes);
      this.cls = saved.cls;
      this.initialized = saved.initialized;
    }
  }

  private printableOrValue(type: Type, span: Span): void {
    if (type.kind === "Unit") this.fail(span, "M-TYPE-004", "값이 없는 것(Unit)은 변수에 담을 수 없어요.");
  }

  private notClassName(name: string, span: Span): void {
    if (this.classes.has(name)) this.fail(span, "M-NAME-006", `${name}은(는) 클래스 이름이에요. 변수에는 다른 이름을 써 주세요.`);
  }

  /** How many values a call gives; a parameter with a default (only in 마중 structures) may be left out. */
  private argCount(args: Expr[], params: ParamInfo[], label: string, span: Span): void {
    const needed = params.filter((param) => !param.optional).length;
    if (args.length < needed || args.length > params.length) {
      const count = needed === params.length ? `${params.length}개` : `${needed}개나 ${params.length}개`;
      this.fail(span, "M-CALL-001", `${label}에는 값을 ${count} 넣어요. 지금은 ${args.length}개예요.`);
    }
  }

  /** Values given to a function, method or constructor, against its parameters. */
  private checkArgs(args: Expr[], params: ParamInfo[], label: string, span: Span): void {
    this.argCount(args, params, label, span);
    args.forEach((arg, index) => {
      const param = params[index]!;
      const type = this.expr(arg, param.type);
      this.platformFlow(arg, type, param.type, "unbox");
      if (!isSubtype(type, param.type)) {
        this.fail(arg.span, "M-TYPE-012", `${label}의 ${param.name}에는 ${typeNameKo(param.type)}을(를) 넣어야 하는데 ${typeNameKo(type)}이(가) 왔어요.`);
      }
    });
  }

  /**
   * Values for a call of something generic (`Box(3)`, `lastOf(xs)`): what each type parameter stands
   * for comes from `<...>`, else from the values given, else from the place the result goes.
   */
  private genericArgs(
    args: Expr[],
    params: ParamInfo[],
    vars: string[],
    explicit: Type[],
    label: string,
    span: Span,
    fromPlace?: (bind: Map<string, Type>) => void,
  ): Map<string, Type> {
    const bind = new Map<string, Type>();
    if (explicit.length > 0) {
      if (explicit.length !== vars.length) this.fail(span, "M-TYPE-003", `${label}에는 < > 안에 타입을 ${vars.length}개 적어요.`);
      vars.forEach((name, i) => bind.set(name, explicit[i]!));
    }
    this.argCount(args, params, label, span);
    fromPlace?.(bind);
    const varSet = new Set(vars);
    const types = args.map((arg, i) => {
      const param = params[i]!;
      const wanted = mentions(param.type, varSet, bind) ? undefined : substitute(param.type, bind);
      const type = this.expr(arg, wanted);
      if (explicit.length === 0) unify(param.type, type, varSet, bind);
      return type;
    });
    for (const name of vars) {
      if (!bind.has(name)) {
        this.fail(span, "M-TYPE-026", `${label}의 ${name}이(가) 어떤 타입인지 알 수 없어요. ${label}<Int>(...)처럼 < > 안에 적어 주세요.`);
      }
    }
    args.forEach((arg, i) => {
      const want = substitute(params[i]!.type, bind);
      this.platformFlow(arg, types[i]!, want, "unbox");
      if (!isSubtype(types[i]!, want)) {
        this.fail(arg.span, "M-TYPE-012", `${label}의 ${params[i]!.name}에는 ${typeNameKo(want)}을(를) 넣어야 하는데 ${typeNameKo(types[i]!)}이(가) 왔어요.`);
      }
    });
    return bind;
  }

  private lookup(name: string): Variable | undefined {
    return this.find(this.scopes, name);
  }

  private find(scopes: Map<string, Variable>[], name: string): Variable | undefined {
    for (let i = scopes.length - 1; i >= 0; i--) {
      const found = scopes[i]!.get(name);
      if (found) return found;
    }
    return undefined;
  }

  private inScope<T>(run: () => T): T {
    this.scopes.push(new Map());
    try {
      return run();
    } finally {
      this.scopes.pop();
    }
  }

  private statement(stmt: Stmt): void {
    switch (stmt.kind) {
      case "VarDecl":
        return this.varDecl(stmt);
      case "Assign":
        return this.assign(stmt);
      case "FunDecl":
        return this.funDecl(stmt);
      case "ClassDecl":
        this.need("class", stmt.span, "class");
        return this.fail(stmt.name.span, "M-FUN-002", "클래스는 파일 맨 바깥에서만 만들어요.");
      case "Return":
        return this.returnStmt(stmt);
      case "Import":
        this.need("import", stmt.span, "import");
        return this.fail(stmt.span, "M-IMPORT-001", "import는 레벨 10부터, fun main()이 있는 파일의 맨 위에 써요.");
      case "ExprStmt":
        if (stmt.expr.kind === "If") return this.ifStatement(stmt.expr);
        if (stmt.expr.kind === "When") return this.whenStatement(stmt.expr);
        this.expr(stmt.expr);
        if (stmt.expr.kind !== "Call") {
          this.fail(stmt.span, "M-STMT-001", "계산한 값을 쓰지 않았어요. 변수에 담거나 println으로 출력해 보세요.");
        }
        return;
      case "While": {
        this.need("while", stmt.span, "while");
        // A variable the loop changes is not known to be non-null when a round starts.
        this.forget(stmt);
        const entry = new Set(this.facts);
        this.condition(stmt.cond);
        const cond = this.nullFacts(stmt.cond);
        this.facts = new Set([...entry, ...cond.t]);
        this.loopBody(stmt.body);
        this.facts = hasBreak(stmt.body.body) ? entry : new Set([...entry, ...cond.f]);
        return;
      }
      case "For":
        return this.forStmt(stmt);
      case "Break":
      case "Continue": {
        const word = stmt.kind === "Break" ? "break" : "continue";
        this.need(stmt.kind === "Break" ? "break" : "continue", stmt.span, word);
        if (this.loops === 0) {
          if (this.lambdaStack.length > 0) {
            this.fail(stmt.span, "M-LAMBDA-002", `람다 안에서는 바깥 반복문의 ${word}를 쓰지 않아요.`);
          }
          if (this.inValueIf) {
            this.fail(stmt.span, "M-STMT-002", `값을 내는 if나 when 안에서는 ${word}를 쓸 수 없어요. 문장으로 바꿔 보세요.`);
          }
          this.fail(stmt.span, "M-STMT-003", `${word}는 반복문(while, for) 안에서만 써요.`);
        }
        return;
      }
    }
  }

  /** Statements in their own scope. */
  private block(block: Block): void {
    this.inScope(() => {
      for (const stmt of block.body) this.statement(stmt);
    });
  }

  private loopBody(body: Block): void {
    this.loops++;
    try {
      this.block(body);
    } finally {
      this.loops--;
    }
  }

  private condition(cond: Expr): void {
    const type = this.operand(cond);
    if (type.kind !== "Boolean") {
      this.fail(cond.span, "M-TYPE-005", `조건에는 Boolean(참/거짓)이 와야 하는데 ${typeNameKo(type)}이(가) 왔어요.`);
    }
  }

  private ifStatement(node: If): void {
    this.need("if", node.span, "if");
    this.condition(node.cond);
    const cond = this.nullFacts(node.cond);
    const before = this.facts;
    this.facts = new Set([...before, ...cond.t]);
    this.block(node.then);
    const thenEnd = { facts: this.facts, jumps: jumps(node.then.body) };
    this.facts = new Set([...before, ...cond.f]);
    if (node.otherwise) this.block(node.otherwise);
    const elseEnd = { facts: this.facts, jumps: node.otherwise !== null && jumps(node.otherwise.body) };
    this.facts = joinFacts([thenEnd, elseEnd]);
    this.result.types.set(node, UNIT);
  }

  /** An `if` that gives a value: it needs `else`, and both branches must give the same type. */
  private ifValue(node: If): Type {
    this.need("if", node.span, "if");
    this.condition(node.cond);
    if (!node.otherwise) {
      this.fail(node.span, "M-TYPE-008", "값으로 쓰는 if에는 else가 꼭 있어야 해요.");
    }
    const cond = this.nullFacts(node.cond);
    return this.branchValues("if", [node.then, node.otherwise], [cond.t, cond.f]);
  }

  /** The branches of a value `if` or `when` must each end in a value, all of the same type. */
  private branchValues(what: "if" | "when", blocks: Block[], known: Variable[][]): Type {
    const outer = { loops: this.loops, inValueIf: this.inValueIf };
    this.loops = 0;
    this.inValueIf = true;
    const before = this.facts;
    const ends: Facts[] = [];
    try {
      const values = blocks.map((block, i) => {
        this.facts = new Set([...before, ...(known[i] ?? [])]);
        const value = this.branchValue(block);
        ends.push(this.facts);
        return value;
      });
      this.facts = joinFacts(ends.map((facts) => ({ facts, jumps: false })));
      const first = values[0]!;
      const common = commonType(values.map((value) => value.type));
      if (common) return common;
      for (const other of values.slice(1)) {
        if (!sameType(first.type, other.type)) {
          const which = what === "if" ? "if의 두 갈래가" : "when의 갈래들이";
          this.fail(
            other.span,
            "M-TYPE-009",
            `${which} 내는 값의 타입이 같아야 해요. 지금은 ${typeNameKo(first.type)}와(과) ${typeNameKo(other.type)}예요.`,
          );
        }
      }
      return first.type;
    } finally {
      this.loops = outer.loops;
      this.inValueIf = outer.inValueIf;
    }
  }

  /**
   * Conditions of a `when`, and that `else` comes once and last. Gives, for each entry, the
   * variables known not to be null in its body (`when { x == null -> ...; else -> x.size }`).
   */
  private whenConditions(node: When): Variable[][] {
    this.need("when", node.span, "when");
    const subject = node.subject ? this.expr(node.subject) : null;
    const known: Variable[][] = [];
    const falseSoFar: Variable[] = [];
    const before = this.facts;
    if (subject?.kind === "Unit") this.fail(node.subject!.span, "M-TYPE-004", "값이 없는 것(Unit)으로는 when을 쓸 수 없어요.");
    node.entries.forEach((entry, index) => {
      if (entry.isElse && index !== node.entries.length - 1) {
        this.fail(entry.span, "M-WHEN-001", "else는 when의 맨 마지막에 한 번만 써요.");
      }
      this.facts = new Set([...before, ...falseSoFar]);
      if (!subject && entry.conditions.length === 1 && entry.conditions[0]!.kind !== "InCheck") {
        this.condition(entry.conditions[0]!);
        const facts = this.nullFacts(entry.conditions[0]!);
        known.push([...falseSoFar, ...facts.t]);
        falseSoFar.push(...facts.f);
        return;
      }
      known.push(entry.isElse ? [...falseSoFar] : []);
      for (const cond of entry.conditions) {
        if (cond.kind === "InCheck") {
          if (!subject) this.fail(cond.span, "M-WHEN-003", "in으로 시작하는 조건은 when (값) { in ... -> }처럼 대상이 있는 when에만 써요.");
          this.result.types.set(cond, this.inCheck(subject, cond.right, cond.negated ? "!in" : "in", cond.span));
          continue;
        }
        if (!subject) {
          this.condition(cond);
          continue;
        }
        const type = this.expr(cond);
        if (!sameType(subject, type) && !(type.kind === "Null" && canBeNull(subject))) {
          this.fail(cond.span, "M-TYPE-013", `when의 대상은 ${typeNameKo(subject)}인데 이 조건은 ${typeNameKo(type)}이에요. 같은 타입끼리 비교해요.`);
        }
      }
    });
    this.facts = before;
    return known;
  }

  private whenStatement(node: When): void {
    const known = this.whenConditions(node);
    const before = this.facts;
    const ends = node.entries.map((entry, i) => {
      this.facts = new Set([...before, ...known[i]!]);
      this.block(entry.body);
      return { facts: this.facts, jumps: jumps(entry.body.body) };
    });
    // Without else, a when can match nothing and go on with what was known before it.
    if (!node.entries.at(-1)?.isElse) ends.push({ facts: before, jumps: false });
    this.facts = joinFacts(ends);
    this.result.types.set(node, UNIT);
  }

  private whenValue(node: When): Type {
    const known = this.whenConditions(node);
    if (!node.entries.at(-1)?.isElse) {
      this.fail(node.span, "M-WHEN-002", "값으로 쓰는 when에는 else가 꼭 있어야 해요.");
    }
    return this.branchValues("when", node.entries.map((entry) => entry.body), known);
  }

  /** Variables known not to be null when `cond` is true (t) and when it is false (f). */
  private nullFacts(cond: Expr): { t: Variable[]; f: Variable[] } {
    if (cond.kind === "Binary" && (cond.op === "==" || cond.op === "!=")) {
      const side = cond.left.kind === "NullLit" ? cond.right : cond.right.kind === "NullLit" ? cond.left : null;
      const prop = side?.kind === "Name" ? this.result.fields.get(side) : undefined;
      // A property's check is remembered only to word the error when it is used anyway (D-75).
      const variable = side?.kind === "Name" ? (this.result.variables.get(side) ?? (prop ? this.propFact(prop) : undefined)) : undefined;
      if (!variable || !canBeNull(variable.type) || this.unstable.has(variable)) return NO_FACTS;
      return cond.op === "!=" ? { t: [variable], f: [] } : { t: [], f: [variable] };
    }
    if (cond.kind === "Binary" && (cond.op === "&&" || cond.op === "||")) {
      const a = this.nullFacts(cond.left);
      const b = this.nullFacts(cond.right);
      return cond.op === "&&"
        ? { t: [...a.t, ...b.t], f: a.f.filter((v) => b.f.includes(v)) }
        : { t: a.t.filter((v) => b.t.includes(v)), f: [...a.f, ...b.f] };
    }
    if (cond.kind === "Unary" && cond.op === "!") {
      const inner = this.nullFacts(cond.operand);
      return { t: inner.f, f: inner.t };
    }
    return NO_FACTS;
  }

  /** Stands for "this property was checked for null" among the facts; never makes a smart cast. */
  private readonly propFacts = new Map<PropInfo, Variable>();
  private propFact(prop: PropInfo): Variable {
    let fact = this.propFacts.get(prop);
    if (!fact) {
      fact = { name: `#${prop.name}`, type: prop.type!, mutable: prop.mutable, span: prop.span };
      this.propFacts.set(prop, fact);
    }
    return fact;
  }

  /** Before a loop: what the loop changes may be null again when a round starts. */
  private forget(node: Stmt): void {
    const names = assignedNames(node);
    for (const variable of [...this.facts]) if (names.has(variable.name)) this.facts.delete(variable);
  }

  /**
   * After `x = value`: what was known of x no longer holds. Kotlin may also learn that x is not null
   * when the value is not, but 마중 waits for an `if (x != null)` (D-76).
   */
  private learn(variable: Variable): void {
    this.facts.delete(variable);
  }

  /** A function in a script (levels 1–4): declared, then checked, before the lines below it. */
  private funDecl(decl: FunDecl): void {
    this.need("fun", decl.span, "fun");
    this.noModifiers(decl.modifiers);
    if (this.current || this.scopes.length > 1) {
      this.fail(decl.name.span, "M-FUN-002", "함수는 파일 맨 바깥에서만 만들어요.");
    }
    const fun = this.funSignature(decl);
    if (this.functions.has(fun.name) || Object.hasOwn(BUILTIN_FUNCTIONS, fun.name)) {
      this.fail(decl.name.span, "M-NAME-002", `${fun.name}이라는 함수는 이미 있어요. 다른 이름을 써 주세요.`);
    }
    // Declared before its body, so it can call itself.
    this.functions.set(fun.name, fun);
    this.result.funs.set(decl, fun);
    this.declaredLater.delete(fun.name);
    this.funBody(decl, fun, null);
  }

  private funSignature(decl: FunDecl): FunInfo {
    this.need("fun", decl.span, "fun");
    const typeParams = this.typeParamNames(decl.typeParams, decl.name.text);
    return this.withTypeParams(typeParams, `fun:${decl.name.text}`, () => {
      const params: FunInfo["params"] = [];
      const seen = new Set<string>();
      for (const param of decl.params) {
        const type = this.typeRef(param.type);
        if (seen.has(param.name.text)) {
          this.fail(param.name.span, "M-NAME-002", `매개변수 ${param.name.text}이(가) 두 번 있어요. 다른 이름을 써 주세요.`);
        }
        this.notClassName(param.name.text, param.name.span);
        seen.add(param.name.text);
        params.push({ name: param.name.text, type });
      }
      const returns = decl.returns ? this.returnType(decl.returns) : UNIT;
      return { name: decl.name.text, typeParams, params, returns, span: decl.name.span };
    });
  }

  /** The body of a function or method: it sees its parameters, and a method sees its class's members. */
  private funBody(decl: FunDecl, fun: FunInfo, cls: ClassInfo | null): void {
    const scope = new Map<string, Variable>();
    for (const param of decl.params) {
      const type = fun.params.find((p) => p.name === param.name.text)!.type;
      scope.set(param.name.text, { name: param.name.text, type, mutable: false, span: param.name.span, param: true });
    }
    const saved = { scopes: [...this.scopes], loops: this.loops, inValueIf: this.inValueIf, current: this.current, cls: this.cls, facts: this.facts };
    this.facts = new Set();
    this.current = { fun, outside: saved.scopes };
    this.cls = cls;
    this.scopes.length = 0;
    this.scopes.push(scope);
    this.loops = 0;
    this.inValueIf = false;
    if (cls) this.typeScope.push({ owner: cls.name, names: new Set(cls.typeParams) });
    this.typeScope.push({ owner: `fun:${fun.name}`, names: new Set(fun.typeParams) });
    try {
      this.block(decl.body!);
    } finally {
      this.typeScope.pop();
      if (cls) this.typeScope.pop();
      this.scopes.length = 0;
      this.scopes.push(...saved.scopes);
      this.loops = saved.loops;
      this.inValueIf = saved.inValueIf;
      this.current = saved.current;
      this.cls = saved.cls;
      this.facts = saved.facts;
    }
    if (fun.returns.kind !== "Unit" && !alwaysReturns(decl.body!.body)) {
      this.fail(
        decl.name.span,
        "M-FUN-001",
        `${fun.name}은(는) ${typeNameKo(fun.returns)}을(를) 돌려주는 함수라, 끝나기 전에 꼭 return해야 해요.`,
        "missing return statement.",
      );
    }
  }

  private returnType(ref: TypeRef): Type {
    if (ref.name === "Unit" && ref.args.length === 0 && !ref.nullable) return UNIT;
    return this.typeRef(ref);
  }

  private returnStmt(stmt: Extract<Stmt, { kind: "Return" }>): void {
    this.need("fun", stmt.span, "return");
    if (!this.current) this.fail(stmt.span, "M-STMT-004", "return은 함수 안에서만 써요.");
    if (this.lambdaStack.length > 0) {
      this.fail(stmt.span, "M-LAMBDA-003", "람다 안에서는 return을 쓰지 않아요. 람다는 마지막 줄의 값을 돌려줘요.");
    }
    if (this.inValueIf) {
      this.fail(stmt.span, "M-STMT-002", "값을 내는 if나 when 안에서는 return을 쓸 수 없어요. 문장으로 바꿔 보세요.");
    }
    const { returns } = this.current.fun;
    if (!stmt.value) {
      if (returns.kind !== "Unit") {
        this.fail(stmt.span, "M-FUN-004", `이 함수는 ${typeNameKo(returns)}을(를) 돌려줘야 해요. return 뒤에 값을 써 주세요.`);
      }
      return;
    }
    if (returns.kind === "Unit") {
      this.fail(stmt.value.span, "M-FUN-003", "값을 돌려주지 않는 함수예요. return 뒤에 값을 쓰지 않아요. 값을 돌려주려면 fun f(): Int처럼 타입을 적어요.");
    }
    const type = this.expr(stmt.value, returns);
    this.platformFlow(stmt.value, type, returns, "unbox");
    if (!isSubtype(type, returns)) {
      this.fail(stmt.value.span, "M-TYPE-011", `이 함수는 ${typeNameKo(returns)}을(를) 돌려줘야 하는데 ${typeNameKo(type)}이(가) 왔어요.`);
    }
  }

  /** A branch of a value `if`: its last line is the value. */
  private branchValue(block: Block): { type: Type; span: Span } {
    return this.inScope(() => {
      const last = block.body.at(-1);
      for (const stmt of block.body.slice(0, -1)) this.statement(stmt);
      if (!last || last.kind !== "ExprStmt") {
        this.fail((last ?? block).span, "M-TYPE-007", "값으로 쓰는 if는 갈래마다 마지막 줄에 값이 있어야 해요.");
      }
      const type = this.expr(last.expr);
      if (type.kind === "Unit") this.fail(last.span, "M-TYPE-007", "값으로 쓰는 if는 갈래마다 마지막 줄에 값이 있어야 해요.");
      return { type, span: last.span };
    });
  }

  private forStmt(stmt: For): void {
    this.need("for", stmt.span, "for");
    let element: Type;
    if (stmt.range.kind === "Range") {
      this.range(stmt.range);
      element = INT;
    } else {
      this.need("forCollection", stmt.range.span, "목록이나 문자열을 for로 도는 것");
      this.rangeAllowed = true;
      let over: Type;
      try {
        over = this.receiver(stmt.range, false);
      } finally {
        this.rangeAllowed = false;
      }
      if (over.kind === "IntRange") element = INT;
      else if (over.kind === "String") element = CHAR;
      else if (hasElems(over)) element = over.elem;
      else if (isMap(over)) {
        this.fail(stmt.range.span, "M-TYPE-020", "맵은 for로 바로 돌지 않아요. for (k in m.keys)처럼 키를 돌아요.");
      } else this.fail(stmt.range.span, "M-TYPE-020", `for로 돌 수 있는 것은 ${this.knows("generics") ? "범위, 목록, 집합, 문자열" : "범위, 목록, 문자열"}이에요. 지금은 ${typeNameKo(over)}이에요.`);
    }
    this.notClassName(stmt.variable.text, stmt.variable.span);
    this.forget(stmt);
    const entry = new Set(this.facts);
    this.inScope(() => {
      const variable: Variable = { name: stmt.variable.text, type: element, mutable: false, span: stmt.variable.span, loop: true };
      this.scopes.at(-1)!.set(variable.name, variable);
      this.result.variables.set(stmt, variable);
      this.loopBody(stmt.body);
    });
    this.facts = entry;
  }

  private range(range: Range): void {
    this.need("range", range.span, range.op === ".." ? ".." : range.op);
    for (const part of [range.start, range.end, range.step]) {
      if (!part) continue;
      const type = this.expr(part);
      if (type.kind !== "Int") {
        this.fail(part.span, "M-TYPE-010", `범위에는 Int(정수)만 써요. 지금은 ${typeNameKo(type)}이에요.`);
      }
    }
  }

  private varDecl(decl: VarDecl): void {
    this.need(decl.mutable ? "var" : "val", decl.span, decl.mutable ? "var" : "val");
    this.noModifiers(decl.modifiers);
    this.notClassName(decl.name.text, decl.name.span);
    const scope = this.scopes.at(-1)!;
    const name = decl.name.text;
    if (scope.has(name)) {
      this.fail(decl.name.span, "M-NAME-002", `${name}이라는 이름은 이미 있어요. 다른 이름을 쓰거나, 값을 바꾸려면 ${name} = ...처럼 써요.`);
    }
    if (!decl.type && levelDef(this.levelAt(decl.span)).requireVarTypes) {
      this.fail(
        decl.name.span,
        "M-LEVEL-004",
        `이 레벨에서는 변수에 타입을 적어요. 예: ${decl.mutable ? "var" : "val"} ${name}: Int = 3`,
      );
    }
    const written = decl.type ? this.typeRef(decl.type) : undefined;
    // `val x = heap.pop()` with Int is an Int at once (D-120); a String stays a T!.
    const initType = written ? this.expr(decl.init, written) : this.unboxedNow(decl.init, this.expr(decl.init));
    if (!written && initType.kind === "Null") {
      this.fail(decl.init.span, "M-NULL-002", `null만으로는 ${name}의 타입을 알 수 없어요. ${decl.mutable ? "var" : "val"} ${name}: Node? = null처럼 타입을 적어요.`);
    }
    const declared = written ?? initType;
    this.assignable(declared, initType, decl.init.span, name, decl.init, "decl");
    const variable: Variable = { name, type: declared, mutable: decl.mutable, span: decl.name.span };
    scope.set(name, variable);
    this.lambdaStack.at(-1)?.add(variable);
    this.result.variables.set(decl, variable);
  }

  private assign(stmt: Assign): void {
    if (stmt.op !== "=") this.need("compoundAssign", stmt.span, stmt.op);
    if (stmt.target.kind === "Index") return this.assignIndex(stmt, stmt.target);
    if (stmt.target.kind === "Member") return this.assignProp(stmt, this.memberProp(stmt.target));
    const local = this.lookup(stmt.target.name);
    const own = !local ? this.ownProp(stmt.target.name, stmt.target.span) : null;
    if (own) return this.assignProp(stmt, own);
    const variable = this.variable(stmt.target.name, stmt.target.span);
    this.result.variables.set(stmt, variable);
    this.result.variables.set(stmt.target, variable);
    this.result.types.set(stmt.target, variable.type);
    if (variable.loop) {
      this.fail(stmt.target.span, "M-VAL-002", `${variable.name}은(는) for의 반복 변수라 바꿀 수 없어요. 다른 변수를 var로 만들어 써 보세요.`);
    }
    if (variable.param) {
      this.fail(stmt.target.span, "M-VAL-003", `${variable.name}은(는) 매개변수라 바꿀 수 없어요. var로 새 변수를 만들어 써 보세요.`);
    }
    if (!variable.mutable) {
      this.fail(
        stmt.target.span,
        "M-VAL-001",
        `${variable.name}은(는) val이라 한 번 정하면 바꿀 수 없어요. 바꾸려면 처음 만들 때 var로 만들어요.`,
        "'val' cannot be reassigned.",
      );
    }
    if (stmt.op === "=") {
      const valueType = this.expr(stmt.value, variable.type);
      this.assignable(variable.type, valueType, stmt.value.span, variable.name, stmt.value, "unbox", true);
      this.learn(variable);
    } else {
      const valueType = this.operand(stmt.value);
      const op = stmt.op.slice(0, 1) as "+" | "-" | "*" | "/" | "%";
      const result = this.arithmetic(op, this.nameType(variable), valueType, stmt.span);
      this.assignable(variable.type, result, stmt.value.span, variable.name);
    }
    if (this.unstableIn.length > 0 && !this.lambdaStack.at(-1)!.has(variable)) this.unstableIn.at(-1)!.add(variable);
  }

  /** Variables assigned inside each stored lambda being checked (compareBy), innermost last. */
  private readonly unstableIn: Set<Variable>[] = [];

  /** A local variable's type where it is used: `Node` rather than `Node?` once checked for null. */
  private nameType(variable: Variable): Type {
    return this.facts.has(variable) ? nonNull(variable.type) : variable.type;
  }

  /** `obj.prop = x`, `this.prop += x`, or a property of the class written by its name alone. */
  private assignProp(stmt: Assign, prop: PropInfo): void {
    const type = stmt.target.kind === "Member" ? this.propType(prop, nonNull(this.result.types.get(stmt.target.object)!)) : prop.type!;
    this.result.fields.set(stmt, prop);
    this.result.fields.set(stmt.target, prop);
    this.result.types.set(stmt.target, type);
    if (!prop.mutable) {
      this.fail(stmt.target.span, "M-VAL-004", `${prop.owner.name}의 ${prop.name}은(는) val이라 바꿀 수 없어요. 바꾸려면 var로 만들어요.`);
    }
    const valueType = this.expr(stmt.value, type);
    if (stmt.op === "=") this.assignable(type, valueType, stmt.value.span, prop.name, stmt.value);
    else {
      const op = stmt.op.slice(0, 1) as "+" | "-" | "*" | "/" | "%";
      this.assignable(type, this.arithmetic(op, type, valueType, stmt.span), stmt.value.span, prop.name);
    }
  }

  /** A property's type on a receiver: `item: T` of a Box<Int> is an Int. */
  private propType(prop: PropInfo, receiver: Type): Type {
    return substitute(prop.type!, this.bindingsFor(receiver, prop.owner));
  }

  /** A method's parameter and return types on a receiver. */
  private methodOn(method: MethodInfo, receiver: Type): { params: FunInfo["params"]; returns: Type } {
    const bind = this.bindingsFor(receiver, method.owner);
    const returns = substitute(method.returns, bind);
    return {
      params: method.params.map((p) => ({ name: p.name, type: substitute(p.type, bind) })),
      returns: method.unchecked && !canBeNull(returns) ? { kind: "Nullable", of: returns, platform: true, generic: true } : returns,
    };
  }

  /** A property of the class being checked, used by its name alone (Kotlin's implicit `this.`). */
  private ownProp(name: string, span: Span): PropInfo | null {
    if (!this.cls) return null;
    const { found, hidden } = this.findMemberOf(this.cls, "props", name, this.cls);
    if (!found) {
      if (hidden) this.hiddenFail(hidden, span);
      return null;
    }
    return this.readyProp(found, span);
  }

  private notBeforeSuper(span: Span): void {
    if (this.inSuperArgs) {
      this.fail(span, "M-NAME-007", "부모에게 넘기는 값에는 생성자 매개변수만 쓸 수 있어요. 아직 객체가 만들어지기 전이라 프로퍼티와 메서드는 쓸 수 없어요.");
    }
  }

  /** A property whose first value is known by now. */
  private readyProp(prop: PropInfo, span: Span): PropInfo {
    if (this.cls && this.ancestors(this.cls).includes(prop.owner)) this.notBeforeSuper(span);
    if (this.initialized && prop.owner === this.cls && !this.initialized.has(prop.name)) {
      this.fail(span, "M-NAME-005", `${prop.name}은(는) 아래쪽에서 만들어요. 위쪽에서 먼저 만든 프로퍼티만 쓸 수 있어요.`);
    }
    if (!prop.type) {
      this.fail(span, "M-TYPE-022", `${prop.owner.name}의 ${prop.name}이 어떤 타입인지 아직 몰라요. ${prop.name}을(를) 만들 때 타입을 적어 주세요. 예: val ${prop.name}: Int = ...`);
    }
    return prop;
  }

  /** `obj.prop` on an object of a class, as the target of an assignment. */
  private memberProp(node: Extract<Expr, { kind: "Member" }>): PropInfo {
    this.need("member", node.name.span, ". 뒤에 이름을 쓰는 것");
    if (node.safe) this.fail(node.span, "M-NULL-004", "?.로 이어진 프로퍼티에는 값을 넣지 않아요. if (x != null) { x.p = ... }처럼 써요.");
    const owner = this.receiver(node.object, false, node.name.text);
    if (owner.kind !== "Class") {
      if (owner.kind === "String" || hasElems(owner) || isMap(owner)) {
        this.fail(node.span, "M-TYPE-023", `${typeNameKo(owner)}의 ${node.name.text}은(는) 바꿀 수 없어요.`);
      }
      this.fail(node.name.span, "M-MEMBER-001", `${typeNameKo(owner)}에는 ${node.name.text}이(가) 없어요.`);
    }
    return this.memberPropOf(node, owner);
  }

  /** A property of an object of a class, seen from where the code is. */
  private memberPropOf(node: Extract<Expr, { kind: "Member" }>, owner: Extract<Type, { kind: "Class" }>): PropInfo {
    this.need("member", node.name.span, ". 뒤에 이름을 쓰는 것");
    const info = this.classes.get(owner.name)!;
    const { found, hidden } = this.findMemberOf(info, "props", node.name.text, this.cls);
    if (found) return this.readyProp(found, node.name.span);
    if (hidden) this.hiddenFail(hidden, node.name.span);
    if (this.findMemberOf(info, "methods", node.name.text, this.cls).found) {
      this.fail(node.name.span, "M-MEMBER-004", `${node.name.text}은(는) 메서드라 ${node.name.text}()처럼 ( )를 붙여 불러요.`);
    }
    return this.fail(node.name.span, "M-MEMBER-001", `${typeNameKo(owner)}에는 ${node.name.text}이(가) 없어요.`);
  }

  /** `list[i] = x` and `list[i] += x`: only a MutableList (or ArrayDeque) can change. */
  private assignIndex(stmt: Assign, target: Index): void {
    this.need("index", target.span, "[ ]");
    const owner = this.receiver(target.object, false);
    if (isMap(owner)) return this.assignMap(stmt, target, owner);
    const element = this.indexOf(target, owner);
    if (owner.kind === "String") {
      this.fail(target.span, "M-TYPE-015", "문자열 안의 글자는 바꿀 수 없어요. 새 문자열을 만들어 주세요.");
    }
    if (owner.kind === "List") {
      this.fail(target.span, "M-MEMBER-005", "List(목록)는 바꿀 수 없어요. 바꾸려면 mutableListOf로 만들어요.");
    }
    const valueType = this.expr(stmt.value, element);
    const name = "이 칸";
    if (stmt.op === "=") {
      this.platformFlow(stmt.value, valueType, element, "element");
      this.assignable(element, valueType, stmt.value.span, name);
    } else {
      const op = stmt.op.slice(0, 1) as "+" | "-" | "*" | "/" | "%";
      this.assignable(element, this.arithmetic(op, element, valueType, stmt.span), stmt.value.span, name);
    }
  }

  /** `m[k] = v`: a MutableMap takes a key and its value. Only `=`: reading m[k] waits for null (level 9). */
  private assignMap(stmt: Assign, target: Index, owner: { kind: "Map" | "MutableMap"; key: Type; value: Type }): void {
    if (owner.kind === "Map") this.fail(target.span, "M-MEMBER-005", "Map(맵)은 바꿀 수 없어요. 바꾸려면 mutableMapOf로 만들어요.");
    if (stmt.op !== "=") {
      this.fail(stmt.span, "M-TYPE-029", `맵에는 ${stmt.op}를 쓰지 않아요. m[k] = m.getOrDefault(k, 0) + 1처럼 써요.`);
    }
    const key = this.expr(target.index, owner.key);
    if (!isSubtype(key, owner.key)) {
      this.fail(target.index.span, "M-TYPE-017", `이 맵의 키는 ${typeNameKo(owner.key)}인데 ${typeNameKo(key)}이(가) 왔어요.`);
    }
    this.result.types.set(target, owner.value);
    const value = this.expr(stmt.value, owner.value);
    this.platformFlow(stmt.value, value, owner.value, "element");
    this.assignable(owner.value, value, stmt.value.span, "맵의 값");
  }

  /** `object[index]`: a Char of a String or an element of a list. */
  private index(node: Index): Type {
    this.need("index", node.span, "[ ]");
    const owner = this.receiver(node.object, false);
    if (isMap(owner) && this.knows("nullable")) {
      const key = this.expr(node.index, owner.key);
      if (!isSubtype(key, owner.key)) {
        this.fail(node.index.span, "M-TYPE-017", `이 맵의 키는 ${typeNameKo(owner.key)}인데 ${typeNameKo(key)}이(가) 왔어요.`);
      }
      return nullable(owner.value);
    }
    if (isMap(owner)) {
      this.fail(
        node.span,
        "M-LEVEL-005",
        "맵에서 m[k]로 값을 읽으면 키가 없을 때 null이 나와요. null은 레벨 9에서 배워요. 지금은 m.getOrDefault(k, 기본값)으로 읽어요.",
      );
    }
    return this.indexOf(node, owner);
  }

  private indexOf(node: Index, owner: Type): Type {
    const indexType = this.expr(node.index);
    let element: Type;
    if (owner.kind === "String") element = CHAR;
    else if (isCollection(owner)) element = owner.elem;
    else this.fail(node.span, "M-TYPE-016", `[ ]는 ${this.knows("generics") ? "목록과 문자열, 맵" : "목록과 문자열"}에만 써요. 지금은 ${typeNameKo(owner)}이에요.`);
    if (indexType.kind !== "Int") {
      this.fail(node.index.span, "M-TYPE-017", `[ ] 안에는 Int(정수) 칸 번호를 써요. 지금은 ${typeNameKo(indexType)}이에요.`);
    }
    this.result.types.set(node, element);
    return element;
  }

  private variable(name: string, span: Span): Variable {
    const found = this.lookup(name);
    if (!found && this.cls && this.current && this.cls.params.some((param) => param.name === name)) {
      this.fail(
        span,
        "M-NAME-008",
        `${name}은(는) 생성자 매개변수라 메서드 안에서는 쓸 수 없어요. class ${this.cls.name}(val ${name}: ...)처럼 val을 붙이면 프로퍼티가 돼요.`,
      );
    }
    if (!found && this.current && this.find(this.current.outside, name)) {
      this.fail(span, "M-NAME-003", `함수 안에서는 함수 밖의 변수 ${name}을(를) 쓸 수 없어요. 매개변수로 넘겨 주세요.`);
    }
    if (!found) {
      const like = closest(name, this.namesInSight());
      this.fail(
        span,
        "M-NAME-001",
        like
          ? `${name}이라는 이름을 찾을 수 없어요. 혹시 ${like}인가요?`
          : `${name}이라는 이름을 찾을 수 없어요. 먼저 val이나 var로 만들었는지, 철자가 맞는지 확인해 보세요.`,
        `unresolved reference '${name}'.`,
      );
    }
    return found;
  }

  /** `assignment`: `x = value`, for which kotlinc's wording is pinned (D-101). */
  private assignable(target: Type, value: Type, span: Span, name: string, expr?: Expr, how: "decl" | "unbox" = "unbox", assignment = false): void {
    if (expr) this.platformFlow(expr, value, target, how);
    if (!isSubtype(value, target)) {
      const [want, got] = [kotlinType(target), kotlinType(value)];
      this.fail(
        span,
        "M-TYPE-001",
        `${name}에는 ${typeNameKo(target)}을(를) 담아야 하는데 ${typeNameKo(value)}이(가) 왔어요.`,
        assignment && want && got ? `assignment type mismatch: actual type is '${got}', but '${want}' was expected.` : undefined,
      );
    }
  }

  /** Variables, properties, functions and classes in sight, for "혹시 score인가요?". */
  private namesInSight(): string[] {
    const names = this.scopes.flatMap((scope) => [...scope.keys()]);
    if (this.cls) for (const c of this.ancestors(this.cls)) names.push(...c.props.keys());
    return [...names, ...this.functions.keys(), ...this.classes.keys()];
  }

  private typeRef(ref: TypeRef): Type {
    if (ref.nullable) {
      this.need("nullable", ref.span, "null이 될 수 있는 타입(?)");
      return nullable(this.typeRef({ ...ref, nullable: false }));
    }
    if (ref.args.length > 0) this.need("typeArgs", ref.span, "< > 안에 타입을 쓰는 것");
    if (Object.hasOwn(KOTLIN_COLLECTIONS, ref.name) && !inStructure(ref.span.file)) this.closed(ref.name, ref.span, ref.name);
    if (ref.name === "PriorityQueue" || ref.name === "Comparator") {
      const opens = featureLevel("lambda") <= this.levelAt(ref.span);
      if (opens && ref.name === "PriorityQueue" && !this.imported && !inStructure(ref.span.file)) {
        this.fail(ref.span, "M-IMPORT-002", "PriorityQueue를 쓰려면 파일 맨 위에 import java.util.PriorityQueue를 써요.");
      }
      if (opens) {
        if (ref.args.length !== 1) this.fail(ref.span, "M-TYPE-003", `${ref.name}에는 < > 안에 타입을 1개 적어요. 예: ${ref.name}<Int>`);
        return { kind: ref.name, elem: this.typeRef(ref.args[0]!) };
      }
    }
    if (this.typeScope.some((scope) => scope.names.has(ref.name))) {
      if (ref.args.length > 0) this.fail(ref.span, "M-TYPE-003", `${ref.name}은(는) 타입 매개변수라 뒤에 < >를 붙이지 않아요.`);
      return { kind: "TypeParam", name: ref.name };
    }
    const withCollections = featureLevel("typeArgs") <= this.level;
    const withMaps = featureLevel("generics") <= this.level;
    // The types a learner writes: Kotlin's collections other than lists are inside 마중 structures (D-114).
    const known = withMaps
      ? "Int, Double, Boolean, Char, String, List, MutableList, Stack, Queue, Grid, Table, Counter"
      : withCollections
        ? "Int, Double, Boolean, Char, String, List, MutableList, Stack, Queue, Grid"
        : "Int, Double, Boolean, Char, String";
    const args = (count: number, example: string) => {
      if (ref.args.length !== count) this.fail(ref.span, "M-TYPE-003", `${ref.name}에는 < > 안에 타입을 ${count}개 적어요. 예: ${example}`);
      return ref.args.map((arg) => this.typeRef(arg));
    };
    if (!ref.nullable && withCollections && isCollectionName(ref.name)) {
      if (ref.args.length !== 1) {
        this.fail(ref.span, "M-TYPE-003", `${ref.name}에는 안에 담을 타입을 하나 적어요. 예: ${ref.name}<Int>`);
      }
      return collection(ref.name, this.typeRef(ref.args[0]!));
    }
    if (!ref.nullable && withMaps && (isSetName(ref.name) || ref.name === "Collection")) {
      const [elem] = args(1, `${ref.name}<Int>`);
      if (ref.name !== "Collection") this.keyType(elem!, ref.span);
      return collection(ref.name as "Set" | "MutableSet" | "Collection", elem!);
    }
    if (!ref.nullable && withMaps && isMapName(ref.name)) {
      const [key, value] = args(2, `${ref.name}<String, Int>`);
      this.keyType(key!, ref.span);
      return mapOf(ref.name, key!, value!);
    }
    const cls = this.classes.get(ref.name);
    if (cls) this.structureOpen(cls, ref.span);
    if (cls && !ref.nullable) {
      if (ref.args.length !== cls.typeParams.length) {
        this.fail(
          ref.span,
          "M-TYPE-003",
          cls.typeParams.length === 0
            ? `${ref.name}에는 < >를 붙이지 않아요.`
            : `${ref.name}에는 < > 안에 타입을 ${cls.typeParams.length}개 적어요. 예: ${ref.name}<${cls.typeParams.map(() => "Int").join(", ")}>`,
        );
      }
      const args = ref.args.map((arg) => this.typeRef(arg));
      args.forEach((arg, i) => this.bind(`${cls.name}.${cls.typeParams[i]}`, arg, ref.span));
      return classType(cls, args);
    }
    const type = typeNamed(ref.name);
    if (!type || ref.args.length > 0 || ref.nullable) {
      this.fail(ref.span, "M-TYPE-003", `${ref.name}이라는 타입을 찾을 수 없어요. ${known} 중에서 골라 보세요.`);
    }
    return type;
  }

  /**
   * What a set holds and what a map's keys are: values that are equal by what they hold (numbers,
   * Chars, Strings, Booleans) or by being the same object (a class). A list as a key would need
   * Kotlin's hashing of lists.
   */
  private keyType(type: Type, span: Span): void {
    type = nonNull(type);
    if (type.kind === "TypeParam") {
      this.keyed.add(this.paramKey(type.name));
      return;
    }
    if (type.kind === "PriorityQueue" || type.kind === "Comparator" || hasElems(type) || isMap(type) || type.kind === "Unit" || type.kind === "IntRange") {
      this.fail(
        span,
        "M-TYPE-025",
        `집합에 담는 값과 맵의 키에는 Int, Double, Char, String, Boolean과 직접 만든 클래스만 써요. ${typeNameKo(type)}은(는) 쓰지 않아요.`,
      );
    }
  }
  /** `Table.K` for the innermost type parameter of this name in sight. */
  private paramKey(name: string): string {
    const scope = [...this.typeScope].reverse().find((each) => each.names.has(name))!;
    return `${scope.owner}.${name}`;
  }

  /** `param` (such as `Table.K`) gets `type` here; checked by checkKeyed. */
  private bind(param: string, type: Type, span: Span): void {
    const from = type.kind === "TypeParam" && this.typeScope.some((scope) => scope.names.has(type.name)) ? this.paramKey(type.name) : null;
    this.bound.push({ param, type, from, span });
  }

  /**
   * A type parameter used as a key passes that on to the parameters it gets its type from
   * (`Counter<K> : Table<K, Int>`), then every type it gets must be a key type.
   */
  private checkKeyed(): void {
    for (let grew = true; grew; ) {
      grew = false;
      for (const { param, from } of this.bound) {
        if (from && this.keyed.has(param) && !this.keyed.has(from)) {
          this.keyed.add(from);
          grew = true;
        }
      }
    }
    for (const { param, type, from, span } of this.bound) {
      if (!from && this.keyed.has(param)) this.keyType(type, span);
    }
  }


  /**
   * An expression whose value is used. `expected` is the type the place wants, which an empty
   * `mutableListOf()` or `ArrayDeque()` needs to know what it holds.
   */
  /**
   * A value of a platform type (`E!`) going where Kotlin wants a non-null one. Kotlin checks it, and
   * a null is a NullPointerException, when the value is unboxed to Int, Double, Boolean or Char, or
   * stored in a variable whose type is written (`decl`). Elsewhere Kotlin may let the null in
   * without a check, so 마중 asks for an explicit null check instead (D-79).
   */
  private platformFlow(expr: Expr, value: Type, target: Type, how: "decl" | "unbox" | "element"): void {
    if (value.kind !== "Nullable" || !value.platform || canBeNull(target)) return;
    // Heap's `return items.poll()` gives T, which Kotlin does not check: what follows is the caller's (D-120).
    if (inStructure(expr.span.file) && target.kind === "TypeParam") return;
    const unboxed = PRIMITIVES.has(target.kind);
    // Heap's T is not checked when it goes into a variable of a written type (D-120): only an Int, Double, ... is.
    if ((how === "decl" && (!value.generic || unboxed)) || (how === "unbox" && unboxed)) {
      this.result.nullChecks.add(expr);
      return;
    }
    this.fail(
      expr.span,
      "M-NULL-003",
      `이 값은 ${value.generic ? "Heap이" : "PriorityQueue가"} 비어 있으면 null이에요. val x: ${typeName(value.of)}? = ...처럼 받아 null인지 검사한 다음 넘겨요.`,
    );
  }

  /**
   * A value of Heap's pop or top whose T is Int, Double, Char or Boolean: Kotlin takes it as that
   * type at once, so a null fails right there (D-120). The value, checked, has the plain type.
   */
  private unboxedNow(expr: Expr, type: Type): Type {
    if (type.kind === "Nullable" && type.generic && PRIMITIVES.has(type.of.kind)) {
      this.result.nullChecks.add(expr);
      return type.of;
    }
    return type;
  }

  /** A value that must not be null here, as an operand of + or <, or a condition. A platform value gets a check. */
  private operand(expr: Expr): Type {
    const type = this.expr(expr);
    if (type.kind === "Nullable" && type.platform) {
      this.result.nullChecks.add(expr);
      return type.of;
    }
    return type;
  }

  /** What stands before `.`, `?.` or `[ ]`: it must not be null unless the call is safe (`?.`). */
  private receiver(object: Expr, safe: boolean, member?: string): Type {
    const type = this.expr(object);
    if (safe) {
      this.need("safeCall", object.span, "?.");
      return nonNull(type);
    }
    if (mustCheckNull(type)) {
      const text = exprText(object);
      const local = object.kind === "Name" && this.result.variables.has(object);
      // kotlinc: a property checked for null is "smart cast ... impossible", anything else "only safe (?.) ...".
      const prop = object.kind === "Name" ? this.result.fields.get(object) : undefined;
      const checked = !!prop && prop.mutable && this.facts.has(this.propFact(prop));
      const shown = kotlinType(type);
      const kotlin = checked && shown
        ? `smart cast to '${kotlinType(nonNull(type))}' is impossible, because '${prop!.name}' is a mutable property that could be mutated concurrently.`
        : shown && type.kind !== "Null"
          ? `only safe (?.) or non-null asserted (!!.) calls are allowed on a nullable receiver of type '${shown}'.`
          : undefined;
      const how = member ? `${text}?.${member}처럼 ?.를 쓰거나 ` : "";
      this.fail(
        object.span,
        "M-NULL-001",
        local
          ? `${text}은(는) null일 수도 있어요. ${how}if (${text} != null) { ... } 안에서 써요.`
          : type.kind === "Null"
            ? "null에는 쓸 수 있는 것이 없어요."
            : `${text}은(는) null일 수도 있어요. ${how}val x = ${text}처럼 변수에 담아 null인지 검사한 다음 써요. 프로퍼티는 검사한 뒤에도 바뀔 수 있어서 바로 검사할 수 없어요.`,
        kotlin,
      );
    }
    if (type.kind === "Nullable") this.result.nullChecks.add(object);
    return nonNull(type);
  }

  private expr(expr: Expr, expected?: Type): Type {
    const type = this.exprType(expr, expected);
    this.result.types.set(expr, type);
    return type;
  }

  private exprType(expr: Expr, expected: Type | undefined): Type {
    switch (expr.kind) {
      case "IntLit":
        return INT;
      case "DoubleLit":
        return DOUBLE;
      case "BoolLit":
        return BOOLEAN;
      case "CharLit":
        return CHAR;
      case "Template": {
        const inserts = expr.parts.filter((part) => part.kind === "Insert");
        if (inserts.length > 0) this.need("templates", inserts[0]!.span, "문자열 안의 $");
        for (const part of inserts) {
          if (part.kind === "Insert") this.printable(this.unboxedNow(part.expr, this.expr(part.expr)), part.expr.span);
        }
        return STRING;
      }
      case "Name": {
        if (!this.lookup(expr.name)) {
          const prop = this.ownProp(expr.name, expr.span);
          if (prop) {
            this.result.fields.set(expr, prop);
            // A parent's property seen in a child: `items` of Stack<T> in SumStack : Stack<Int>() holds Ints.
            return this.propType(prop, this.cls!.type);
          }
        }
        const variable = this.variable(expr.name, expr.span);
        this.result.variables.set(expr, variable);
        return this.nameType(variable);
      }
      case "NullLit":
        this.need("nullable", expr.span, "null");
        return NULL;
      case "Elvis": {
        this.need("elvis", expr.span, "?:");
        const left = this.expr(expr.left);
        const right = this.expr(expr.right, expected ?? nonNull(left));
        const common = commonType([nonNull(left), right]);
        if (!common) {
          this.fail(expr.span, "M-TYPE-009", `?:의 양쪽은 타입이 같아야 해요. 지금은 ${typeNameKo(nonNull(left))}와(과) ${typeNameKo(right)}예요.`);
        }
        return common;
      }
      case "Lambda":
        this.need("lambda", expr.span, "람다");
        return this.fail(expr.span, "M-LAMBDA-001", "람다는 list.filter { it > 0 }처럼 람다를 받는 함수에 넘길 때만 써요.");
      case "This":
        this.need("this", expr.span, "this");
        if (!this.cls) this.fail(expr.span, "M-THIS-001", "this는 클래스 안에서만 써요.");
        this.notBeforeSuper(expr.span);
        return this.cls.type;
      case "Super":
        this.need("super", expr.span, "super");
        return this.fail(expr.span, "M-SUPER-001", "super는 super.메서드()처럼 부모의 메서드를 부를 때만 써요.");
      case "Unary": {
        const operand = this.operand(expr.operand);
        if (expr.op === "!") {
          this.need("logic", expr.span, "!");
          if (operand.kind !== "Boolean") this.fail(expr.span, "M-TYPE-002", `${typeNameKo(operand)}에는 !를 붙일 수 없어요. !는 Boolean(참/거짓)에만 써요.`);
          return BOOLEAN;
        }
        if (!isNumber(operand)) this.fail(expr.span, "M-TYPE-002", `${typeNameKo(operand)}에는 -를 붙일 수 없어요.`);
        return operand;
      }
      case "Binary": {
        if (expr.op === "in" || expr.op === "!in") {
          const left = this.expr(expr.left);
          return this.inCheck(left, expr.right, expr.op, expr.span);
        }
        if (expr.op === "&&" || expr.op === "||") {
          // The right side runs only when the left is true (&&) or false (||), and knows so.
          const left = this.operand(expr.left);
          const facts = this.nullFacts(expr.left);
          const before = this.facts;
          this.facts = new Set([...before, ...(expr.op === "&&" ? facts.t : facts.f)]);
          const right = this.operand(expr.right);
          this.facts = before;
          return this.logic(expr.op, left, right, expr.span);
        }
        if (expr.op === "==" || expr.op === "!=") {
          const left = this.expr(expr.left);
          const right = this.expr(expr.right);
          for (const [side, type, other] of [[expr.left, left, right], [expr.right, right, left]] as const) {
            if (type.kind === "Nullable" && type.generic && other.kind === "Null") {
              this.fail(side.span, "M-NULL-005", "Heap이 비었는지는 꺼낸 값을 null과 비교하지 말고 isEmpty()로 확인해요.");
            }
          }
          return this.compare(expr.op, this.unboxedNow(expr.left, left), this.unboxedNow(expr.right, right), expr.span);
        }
        const left = this.operand(expr.left);
        const right = this.operand(expr.right);
        switch (expr.op) {
          case "<":
          case "<=":
          case ">":
          case ">=":
            return this.compare(expr.op, left, right, expr.span);
          default:
            return this.arithmetic(expr.op, left, right, expr.span);
        }
      }
      case "Call":
        return expr.callee.kind === "Member" ? this.methodCall(expr, expr.callee) : this.call(expr, expected);
      case "Member":
        return this.property(expr);
      case "Index":
        return this.index(expr);
      case "If":
        return this.ifValue(expr);
      case "When":
        return this.whenValue(expr);
      case "Range":
        this.need("range", expr.span, expr.op);
        return this.fail(
          expr.span,
          "M-TYPE-006",
          this.knows("in") ? "범위는 for (i in 1..10)나 x in 1..10처럼 in 뒤에서만 써요." : "범위는 for (i in 1..10)처럼 for 안에서만 써요.",
        );
      case "InCheck":
        return this.fail(expr.span, "M-WHEN-003", "in으로 시작하는 조건은 when (값) { in ... -> } 안에서만 써요.");
    }
  }

  /** `x in xs`, `x !in 1..10`, and `in ...` of a `when (x)`: whether a range, list, set or map's keys has x. */
  private inCheck(left: Type, right: Expr, op: "in" | "!in", span: Span): Type {
    this.need("in", span, op);
    if (right.kind === "Range") {
      this.range(right);
      if (right.step) this.fail(right.step.span, "M-TYPE-027", "in 뒤의 범위에는 step을 쓰지 않아요. 1..10처럼 써요.");
      this.result.types.set(right, INT_RANGE);
      if (left.kind !== "Int") this.fail(span, "M-TYPE-002", `Int 범위에는 Int(정수)가 있는지만 물어봐요. 지금은 ${typeNameKo(left)}이에요.`);
      return BOOLEAN;
    }
    const over = this.expr(right);
    let elem: Type;
    if (isMap(over)) elem = over.key;
    else if (hasElems(over)) elem = over.elem;
    else return this.fail(right.span, "M-TYPE-028", `${op} 뒤에는 범위, 목록, 집합, 맵을 써요. 지금은 ${typeNameKo(over)}이에요.`);
    if (!isSubtype(left, elem)) {
      this.fail(span, "M-TYPE-002", `${typeNameKo(over)}에는 ${typeNameKo(elem)}만 들어 있어서 ${typeNameKo(left)}이(가) 있는지 물어볼 수 없어요.`);
    }
    return BOOLEAN;
  }

  /** Kotlin's arithmetic: Int with Int stays Int, Double wins, and a String on the left takes anything with +. */
  private arithmetic(op: "+" | "-" | "*" | "/" | "%", left: Type, right: Type, span: Span): Type {
    if (op === "+" && left.kind === "String") {
      this.printable(right, span);
      return STRING;
    }
    if (isNumber(left) && isNumber(right)) {
      return left.kind === "Double" || right.kind === "Double" ? DOUBLE : INT;
    }
    if (op === "+" && right.kind === "String") {
      this.fail(span, "M-TYPE-002", `${typeNameKo(left)} 뒤에 문자열을 바로 더할 수 없어요. 문자열을 앞에 두거나 "\${...}"를 써 보세요.`);
    }
    return this.fail(span, "M-TYPE-002", `${typeNameKo(left)}와(과) ${typeNameKo(right)}은(는) ${op}로 계산할 수 없어요.`);
  }

  /**
   * `==` needs two values of the same type. `<` and the like compare numbers (Int with Double too),
   * Chars with Chars and Strings with Strings.
   */
  private compare(op: "==" | "!=" | "<" | "<=" | ">" | ">=", left: Type, right: Type, span: Span): Type {
    this.need("comparison", span, op);
    const ordered =
      (isNumber(left) && isNumber(right)) ||
      (left.kind === "Char" && right.kind === "Char") ||
      (left.kind === "String" && right.kind === "String");
    const withNull = left.kind === "Null" || right.kind === "Null";
    const comparable = (withNull || isSubtype(left, right) || isSubtype(right, left)) && left.kind !== "Unit" && left.kind !== "IntRange";
    const ok = op === "==" || op === "!=" ? comparable : ordered;
    if (!ok) {
      this.fail(span, "M-TYPE-002", `${typeNameKo(left)}와(과) ${typeNameKo(right)}은(는) ${op}로 비교할 수 없어요.`);
    }
    return BOOLEAN;
  }

  private logic(op: "&&" | "||", left: Type, right: Type, span: Span): Type {
    this.need("logic", span, op);
    if (left.kind !== "Boolean" || right.kind !== "Boolean") {
      this.fail(span, "M-TYPE-002", `${op}는 Boolean(참/거짓)끼리만 써요. 지금은 ${typeNameKo(left)}와(과) ${typeNameKo(right)}이에요.`);
    }
    return BOOLEAN;
  }

  private printable(type: Type, span: Span): void {
    if (type.kind === "Unit") this.fail(span, "M-TYPE-004", "값이 없는 것(Unit)은 출력하거나 문자열에 넣을 수 없어요.");
    if (type.kind === "Null") return;
    if (type.kind === "Nullable") return this.printable(type.of, span);
    if (type.kind === "PriorityQueue") {
      this.fail(span, "M-TYPE-021", "PriorityQueue는 안에 든 차례가 정렬된 차례와 달라서 출력하지 않아요. poll()로 하나씩 꺼내 출력해요.");
    }
    if (type.kind === "Comparator") this.fail(span, "M-TYPE-021", "비교 기준(compareBy)은 출력할 수 없어요.");
    if (hasElems(type)) return this.printable(type.elem, span);
    if (isMap(type)) {
      this.printable(type.key, span);
      return this.printable(type.value, span);
    }
    // A 마중 structure prints its elements; whether they print is asked where T is known (below).
    if (type.kind === "TypeParam" && inStructure(span.file)) return;
    if (type.kind === "TypeParam") {
      this.fail(span, "M-TYPE-024", `${type.name}은(는) 무엇이든 될 수 있어서 출력하는 모양을 정할 수 없어요. 출력은 ${type.name}이(가) 정해진 바깥에서 해요.`);
    }
    if (type.kind === "Class" && this.classes.get(type.name)!.isInterface) {
      this.fail(
        span,
        "M-TYPE-021",
        `${type.name}은(는) 인터페이스라 출력하는 모양이 정해져 있지 않아요. 이름을 돌려주는 메서드를 만들어 그 값을 출력해 보세요.`,
      );
    }
    const structure = type.kind === "Class" && inStructure(this.classes.get(type.name)!.decl.span.file);
    if (type.kind === "Class" && structure && !this.classes.get(type.name)!.printable) {
      this.fail(span, "M-TYPE-021", `${type.name}은(는) 안에 든 차례가 꺼내는 차례와 달라서 출력하지 않아요. pop()으로 하나씩 꺼내 출력해요.`);
    }
    if (type.kind === "Class" && structure) {
      for (const arg of type.args) this.printable(arg, span);
    }
    if (type.kind === "Class" && !this.classes.get(type.name)!.printable) {
      this.fail(
        span,
        "M-TYPE-021",
        `${type.name}은(는) 출력하는 모양이 정해져 있지 않아요. 클래스 안에 override fun toString(): String { ... }을 만들어 주세요(레벨 6).`,
      );
    }
  }

  private call(call: Call, expected: Type | undefined): Type {
    const name = (call.callee as Extract<Call["callee"], { kind: "Name" }>).name;
    const fun = this.functions.get(name);
    const own = this.cls ? this.findMemberOf(this.cls, "methods", name, this.cls) : null;
    const made = this.classes.get(name);
    if (call.typeArgs.length > 0) {
      this.need("typeArgs", call.span, "< > 안에 타입을 쓰는 것");
      const generic = own?.found
        ? false
        : fun
          ? fun.typeParams.length > 0
          : made
            ? made.typeParams.length > 0
            : Object.hasOwn(COLLECTION_MAKERS, name) || name === "compareBy" || name === "PriorityQueue";
      if (!generic) {
        this.fail(
          call.callee.span,
          "M-CALL-004",
          this.knows("generics")
            ? `${name}에는 < >로 타입을 적지 않아요. < >는 타입 매개변수가 있는 함수와 클래스, 목록을 만들 때 써요.`
            : "< >로 타입을 적는 것은 listOf, mutableListOf와 Stack, Queue, Grid 같은 마중 자료구조에만 써요.",
        );
      }
    }
    if (own?.found) {
      this.notBeforeSuper(call.callee.span);
      this.result.methods.set(call, { method: own.found, via: "this" });
      const { params, returns } = this.methodOn(own.found, this.cls!.type);
      this.checkArgs(call.args, params, own.found.name, call.span);
      return returns;
    }
    if (own?.hidden && !fun) this.hiddenFail(own.hidden, call.callee.span);
    if (fun) return this.callFunction(call, fun, expected);
    if (made) {
      this.structureOpen(made, call.callee.span);
      if (made.abstract) {
        const what = made.isInterface ? "인터페이스" : "abstract class";
        // kotlinc names an interface with what it extends; pinned for one that extends nothing.
        const kotlin = !made.isInterface
          ? "cannot create an instance of an abstract class."
          : made.interfaces.length === 0 && made.typeParams.length === 0
            ? `interface 'interface ${name} : Any' does not have constructors.`
            : undefined;
        this.fail(call.callee.span, "M-ABSTRACT-002", `${name}은(는) ${what}라 바로 만들 수 없어요. ${name}을(를) 이어받은 클래스로 만들어요.`, kotlin);
      }
      this.result.constructs.set(call, made);
      if (made.typeParams.length === 0) {
        this.checkArgs(call.args, made.params, made.name, call.span);
        return made.type;
      }
      const vars = made.typeParams;
      const bind = this.genericArgs(
        call.args,
        made.params,
        vars,
        call.typeArgs.map((arg) => this.typeRef(arg)),
        name,
        call.span,
        (b) => {
          if (expected?.kind !== "Class") return;
          const seen = asSupertype(made.type, expected.shape);
          if (seen) unify(seen, expected, new Set(vars), b);
        },
      );
      for (const name of vars) this.bind(`${made.name}.${name}`, bind.get(name)!, call.span);
      // 마중 Heap without an order orders its values naturally, which they must have, as for PriorityQueue.
      const elem = bind.get(vars[0]!)!;
      if (inStructure(made.decl.span.file) && call.args.length < made.params.length && !isOrdered(elem)) {
        this.fail(
          call.span,
          "M-TYPE-030",
          `${typeNameKo(elem)}은(는) 크기 순서가 없어서 무엇을 먼저 꺼낼지 몰라요. ${name}<${typeName(elem)}>(compareBy { ... })처럼 기준을 넣어요.`,
        );
      }
      return substitute(made.type, bind);
    }
    if (Object.hasOwn(COLLECTION_MAKERS, name)) return this.makeCollection(call, name, expected);
    if (name === "repeat") {
      this.apiOpen(name, call.callee.span, name);
      if (call.args.length !== 2) this.fail(call.span, "M-CALL-001", "repeat에는 횟수와 람다를 넣어요. 예: repeat(3) { println(it) }");
      const times = this.operand(call.args[0]!);
      if (times.kind !== "Int") this.fail(call.args[0]!.span, "M-TYPE-012", `repeat의 횟수에는 Int(정수)를 넣어요. 지금은 ${typeNameKo(times)}이에요.`);
      this.lambda(call.args[1]!, [INT], "Unit", true, "repeat");
      return UNIT;
    }
    if (name === "MutableList") {
      // MutableList(rows) { ... }: Kotlin's own way to fill a list, which only 마중 Grid writes (D-118).
      this.apiOpen(name, call.callee.span, name);
      if (call.args.length !== 2) this.fail(call.span, "M-CALL-001", "MutableList에는 크기와 람다를 넣어요.");
      const size = this.operand(call.args[0]!);
      if (size.kind !== "Int") this.fail(call.args[0]!.span, "M-TYPE-012", `MutableList의 크기에는 Int(정수)를 넣어요. 지금은 ${typeNameKo(size)}이에요.`);
      return collection("MutableList", this.lambda(call.args[1]!, [INT], "Any", true, "MutableList"));
    }
    if (name === "compareBy") return this.compareBy(call, expected);
    if (name === "PriorityQueue") return this.priorityQueue(call, expected);
    if (NUMBER_PAIRS.has(name)) return this.numberPair(call, name);
    const builtin = Object.hasOwn(BUILTIN_FUNCTIONS, name) ? BUILTIN_FUNCTIONS[name] : undefined;
    if (!builtin) {
      if (this.declaredLater.has(name)) {
        this.fail(call.callee.span, "M-NAME-004", `${name} 함수는 아래쪽에서 만들어요. 쓰기 전에, 위쪽에서 먼저 만들어 주세요.`);
      }
      if (this.lookup(name)) this.fail(call.callee.span, "M-CALL-003", `${name}은(는) 변수라서 ( )로 부를 수 없어요.`);
      const what = featureLevel("class") <= this.level ? "함수나 클래스를" : "함수를";
      this.fail(call.callee.span, "M-NAME-001", `${name}이라는 ${what} 찾을 수 없어요. 철자가 맞는지 확인해 보세요.`);
    }
    const opens = apiLevel(name)!;
    if (opens > this.levelAt(call.callee.span)) {
      this.fail(call.callee.span, "M-LEVEL-003", `${name}은(는) 레벨 ${opens}에서 배워요. 이 파일은 레벨 ${this.level}이에요.`);
    }
    if (call.args.length < builtin.minArgs || call.args.length > builtin.maxArgs) {
      const count = builtin.minArgs === builtin.maxArgs ? `${builtin.minArgs}개` : `${builtin.minArgs}~${builtin.maxArgs}개`;
      this.fail(call.span, "M-CALL-001", `${name}에는 값을 ${count} 넣어요. 지금은 ${call.args.length}개예요.`);
    }
    for (const arg of call.args) this.printable(this.unboxedNow(arg, this.expr(arg)), arg.span);
    return builtin.returns;
  }

  /** `compareBy<Task> { it.priority }`: the order of T by what the lambda gives back. */
  private compareBy(call: Call, expected: Type | undefined): Type {
    this.apiOpen("compareBy", call.callee.span, "compareBy");
    if (call.args.length !== 1) this.fail(call.span, "M-CALL-001", "compareBy에는 람다 하나를 넣어요. 예: compareBy<Task> { it.priority }");
    if (call.typeArgs.length > 1) this.fail(call.span, "M-CALL-004", "compareBy에는 < > 안에 타입을 하나만 적어요.");
    // A place that takes Comparator<T>? (마중 Heap's order) tells T as well.
    const place = expected?.kind === "Nullable" ? expected.of : expected;
    const elem = call.typeArgs.length > 0 ? this.typeRef(call.typeArgs[0]!) : place?.kind === "Comparator" ? place.elem : undefined;
    if (!elem) this.fail(call.span, "M-TYPE-026", "compareBy가 무엇을 비교하는지 알 수 없어요. compareBy<Task> { ... }처럼 < > 안에 적어 주세요.");
    // The lambda is kept and called later, so what it changes cannot be trusted afterwards.
    this.lambda(call.args[0]!, [elem], "Ordered", false, "compareBy");
    return { kind: "Comparator", elem };
  }

  /** `PriorityQueue<Int>()`, or with a Comparator: `PriorityQueue<Task>(compareBy { it.rank })`. */
  private priorityQueue(call: Call, expected: Type | undefined): Type {
    this.apiOpen("PriorityQueue", call.callee.span, "PriorityQueue");
    if (!this.imported && !inStructure(call.callee.span.file)) {
      this.fail(call.callee.span, "M-IMPORT-002", "PriorityQueue를 쓰려면 파일 맨 위에 import java.util.PriorityQueue를 써요.");
    }
    if (call.args.length > 1) this.fail(call.span, "M-CALL-001", "PriorityQueue()에는 값을 넣지 않거나 compareBy 하나를 넣어요.");
    if (call.typeArgs.length > 1) this.fail(call.span, "M-CALL-004", "PriorityQueue에는 < > 안에 타입을 하나만 적어요.");
    let elem = call.typeArgs.length > 0 ? this.typeRef(call.typeArgs[0]!) : expected?.kind === "PriorityQueue" ? expected.elem : undefined;
    const comparator = call.args[0];
    if (comparator) {
      // A Comparator<T>? that is null orders naturally, as Java's PriorityQueue(null) does: 마중 Heap's `order`.
      const given = this.expr(comparator, elem ? { kind: "Comparator", elem } : undefined);
      const type = given.kind === "Nullable" ? given.of : given;
      if (type.kind !== "Comparator") {
        this.fail(comparator.span, "M-TYPE-012", `PriorityQueue에는 compareBy로 만든 비교 기준을 넣어요. 지금은 ${typeNameKo(type)}이에요.`);
      }
      elem ??= type.elem;
      if (!isSubtype(elem, type.elem)) {
        this.fail(comparator.span, "M-TYPE-012", `${typeNameKo(elem)}의 우선순위 큐에 ${typeNameKo(type)}을(를) 넣었어요.`);
      }
    }
    if (!elem) this.fail(call.span, "M-TYPE-014", "빈 PriorityQueue()는 안에 담을 타입을 알려 줘야 해요. 예: PriorityQueue<Int>()");
    if (!comparator && !isOrdered(elem)) {
      this.fail(
        call.span,
        "M-TYPE-030",
        `${typeNameKo(elem)}은(는) 크기 순서가 없어서 무엇을 먼저 꺼낼지 몰라요. PriorityQueue<${typeName(elem)}>(compareBy { ... })처럼 기준을 넣어요.`,
      );
    }
    return { kind: "PriorityQueue", elem };
  }

  /**
   * A lambda handed to a standard function, given `gives` and checked against what it must give
   * back. `inline` lambdas run right away (filter, forEach); compareBy keeps its lambda for later.
   */
  private lambda(node: Expr, gives: Type[], wants: "Boolean" | "Unit" | "Number" | "Ordered" | "Any", inline: boolean, label: string): Type {
    if (node.kind !== "Lambda") {
      this.fail(node.span, "M-LAMBDA-001", `${label}에는 { it ... }처럼 람다를 넘겨요.`);
    }
    this.need("lambda", node.span, "람다");
    if (node.params.length > 0 && node.params.length !== gives.length) {
      this.fail(node.span, "M-LAMBDA-004", `${label}의 람다는 값을 ${gives.length}개 받아요. 지금은 ${node.params.length}개예요.`);
    }
    const names = node.params.length > 0 ? node.params : [{ kind: "Ident" as const, text: "it", span: node.span }];
    const params: Variable[] = names.map((param, i) => {
      if (param.text !== "it") this.notClassName(param.text, param.span);
      return { name: param.text, type: gives[i]!, mutable: false, span: param.span, param: true };
    });
    this.result.lambdas.set(node, params);
    const saved = { loops: this.loops, inValueIf: this.inValueIf, facts: this.facts };
    // Inside the lambda only vals keep what was known of them: a var may change before it runs.
    this.facts = new Set([...this.facts].filter((variable) => !variable.mutable));
    this.loops = 0;
    this.inValueIf = false;
    this.lambdaStack.push(new Set(params));
    if (!inline) this.unstableIn.push(new Set());
    let result: Type = UNIT;
    try {
      this.inScope(() => {
        for (const param of params) this.scopes.at(-1)!.set(param.name, param);
        const last = node.body.at(-1);
        const valueLast = wants !== "Unit" && last?.kind === "ExprStmt";
        for (const stmt of valueLast ? node.body.slice(0, -1) : node.body) this.statement(stmt);
        if (wants === "Unit") return;
        if (!valueLast) this.fail((last ?? node).span, "M-LAMBDA-005", `${label}의 람다는 마지막 줄에 돌려줄 값을 써요.`);
        result = this.operand(last.expr);
        const ok =
          wants === "Boolean"
            ? result.kind === "Boolean"
            : wants === "Number"
              ? isNumber(result)
              : wants === "Ordered"
                ? isOrdered(result) || result.kind === "Boolean"
                : result.kind !== "Unit";
        if (!ok) {
          const want = { Boolean: "Boolean(참/거짓)", Number: "Int나 Double(수)", Ordered: "크기를 비교할 수 있는 값(수, 문자, 문자열)", Any: "값" }[wants];
          this.fail(last.span, "M-LAMBDA-006", `${label}의 람다는 ${want}을(를) 돌려줘야 하는데 ${typeNameKo(result)}이(가) 나와요.`);
        }
      });
    } finally {
      this.lambdaStack.pop();
      const changed = inline ? null : this.unstableIn.pop()!;
      this.loops = saved.loops;
      this.inValueIf = saved.inValueIf;
      this.facts = saved.facts;
      for (const name of assignedNames(node)) {
        const variable = this.lookup(name);
        if (!variable) continue;
        this.facts.delete(variable);
        if (changed) this.unstable.add(variable);
      }
    }
    this.result.types.set(node, result);
    return result;
  }

  private apiOpen(key: string, span: Span, what: string): void {
    const opens = apiLevel(key);
    if (opens === undefined && !inStructure(span.file)) this.closed(key, span, what);
    if (opens !== undefined && opens > this.levelAt(span)) {
      this.fail(span, "M-LEVEL-003", `${what}은(는) 레벨 ${opens}에서 배워요. 이 파일은 레벨 ${this.level}이에요.`);
    }
  }

  /**
   * API no level opens: Kotlin's collections, which 마중 structures hold (D-114), and what only a
   * structure's source writes (D-118). The semantics examples may use the collections (D-122).
   */
  private closed(key: string, span: Span, what: string): void {
    const instead = kotlinCollection(key);
    if (instead && this.collections) return;
    if (instead) this.fail(span, "M-API-002", `${what}은(는) 마중 자료구조가 안에 품은 Kotlin 컬렉션이에요. 마중 자료구조 ${instead} 써요.`);
    this.fail(span, "M-API-001", `${what}은(는) 마중 자료구조 안에서만 써요. 학생 코드에서는 쓰지 않아요.`);
  }

  /** `listOf(...)`, `mutableListOf<Int>()`, `ArrayDeque()`. The element type comes from <>, the values or the place. */
  private makeCollection(call: Call, name: string, expected: Type | undefined): Type {
    const kind = COLLECTION_MAKERS[name]!;
    this.apiOpen(name, call.callee.span, name);
    if (kind === "MutableMap") {
      if (call.args.length > 0) this.fail(call.span, "M-CALL-001", "mutableMapOf()는 빈 맵으로 만들고, m[키] = 값으로 넣어요.");
      if (call.typeArgs.length > 0 && call.typeArgs.length !== 2) this.fail(call.span, "M-CALL-004", "mutableMapOf에는 < > 안에 키와 값의 타입을 2개 적어요. 예: mutableMapOf<String, Int>()");
      const [key, value] =
        call.typeArgs.length > 0 ? call.typeArgs.map((arg) => this.typeRef(arg)) : expected && isMap(expected) ? [expected.key, expected.value] : [];
      if (!key || !value) {
        this.fail(call.span, "M-TYPE-014", "빈 mutableMapOf()는 키와 값의 타입을 알려 줘야 해요. 예: mutableMapOf<String, Int>()");
      }
      this.keyType(key, call.span);
      return mapOf("MutableMap", key, value);
    }
    if (kind === "ArrayDeque" && call.args.length > 0) {
      this.fail(call.span, "M-CALL-001", "ArrayDeque()에는 값을 넣지 않아요. 만든 다음에 addLast로 넣어요.");
    }
    const wanted = call.typeArgs.length > 0 ? this.typeRef(call.typeArgs[0]!) : expected && hasElems(expected) ? expected.elem : undefined;
    if (call.typeArgs.length > 1) this.fail(call.span, "M-CALL-004", `${name}에는 < > 안에 타입을 하나만 적어요.`);
    const types = call.args.map((arg) => {
      const type = this.expr(arg, wanted);
      if (type.kind === "Nullable" && type.platform) this.platformFlow(arg, type, nonNull(type), "element");
      return type;
    });
    let elem = wanted;
    if (!elem || (call.typeArgs.length === 0 && !types.every((type) => isSubtype(type, elem!)))) elem = commonType(types) ?? types[0];
    if (!elem) {
      this.fail(call.span, "M-TYPE-014", `빈 ${name}()은 안에 담을 타입을 알려 줘야 해요. 예: ${name}<Int>() 또는 val xs: ${kind}<Int> = ${name}()`);
    }
    call.args.forEach((arg, index) => {
      if (!isSubtype(types[index]!, elem!)) {
        this.fail(arg.span, "M-TYPE-019", `목록에 넣는 값들은 타입이 같아야 해요. ${typeNameKo(elem!)} 목록에 ${typeNameKo(types[index]!)}이(가) 왔어요.`);
      }
    });
    if (kind === "MutableSet") this.keyType(elem, call.span);
    return collection(kind, elem);
  }

  /** maxOf and minOf: two numbers of one type. */
  private numberPair(call: Call, name: string): Type {
    this.apiOpen(name, call.callee.span, name);
    if (call.args.length !== 2) this.fail(call.span, "M-CALL-001", `${name}에는 값을 2개 넣어요. 지금은 ${call.args.length}개예요.`);
    const [a, b] = call.args.map((arg) => this.expr(arg));
    if (!isNumber(a!) || !sameType(a!, b!)) {
      this.fail(call.span, "M-TYPE-002", `${name}에는 같은 타입의 수 2개를 넣어요. 지금은 ${typeNameKo(a!)}와(과) ${typeNameKo(b!)}이에요.`);
    }
    return a!;
  }

  /** The member `name` of a value, with errors that say where it does live. */
  private member(owner: Type, name: Member["name"], span: Span): Member {
    this.need("member", span, ". 뒤에 이름을 쓰는 것");
    if (isMap(owner) && name === "get" && !this.knows("nullable")) {
      this.fail(span, "M-LEVEL-005", "맵의 get은 키가 없을 때 null을 돌려줘요. null은 레벨 9에서 배워요. 지금은 getOrDefault(k, 기본값)을 써요.");
    }
    const found = findMember(owner, name);
    if (found) {
      this.apiOpen(`${found.owner}.${found.name}`, span, name);
      return found;
    }
    if (isMap(owner) && owner.kind === "Map" && findMember(mapOf("MutableMap", owner.key, owner.value), name)) {
      this.fail(span, "M-MEMBER-005", `Map(맵)은 바꿀 수 없어서 ${name}이(가) 없어요. 바꾸려면 mutableMapOf로 만들어요.`);
    }
    if (isSet(owner) && owner.kind === "Set" && findMember(collection("MutableSet", owner.elem), name)) {
      this.fail(span, "M-MEMBER-005", `Set(집합)은 바꿀 수 없어서 ${name}이(가) 없어요. 바꾸려면 mutableSetOf로 만들어요.`);
    }
    if (isCollection(owner)) {
      const elsewhere = MEMBERS.find((m) => m.owner !== "String" && m.name === name);
      if (elsewhere && owner.kind === "List" && elsewhere.owner === "MutableList") {
        this.fail(span, "M-MEMBER-005", `List(목록)는 바꿀 수 없어서 ${name}이(가) 없어요. 바꾸려면 mutableListOf로 만들어요.`);
      }
      if (elsewhere?.owner === "ArrayDeque") {
        const hint = name === "removeLast" ? " MutableList에서는 removeAt(list.size - 1)처럼 써요." : name === "removeFirst" ? " MutableList에서는 removeAt(0)처럼 써요." : "";
        const where = this.collections || inStructure(span.file) ? "ArrayDeque에" : "마중 자료구조 Stack(pop)과 Queue(dequeue)에 비슷한 것이";
        this.fail(span, "M-MEMBER-002", `${name}은(는) ${where} 있어요.${hint}`);
      }
    }
    return this.fail(span, "M-MEMBER-001", `${typeNameKo(owner)}에는 ${name}이(가) 없어요.`);
  }

  /** A method of a class seen from where the call is, with errors that say why it cannot be called. */
  private classMethod(info: ClassInfo, name: string, span: Span, owner: Type): MethodInfo {
    const { found, hidden } = this.findMemberOf(info, "methods", name, this.cls);
    if (found) return found;
    if (hidden) this.hiddenFail(hidden, span);
    if (this.findMemberOf(info, "props", name, this.cls).found) {
      this.fail(span, "M-MEMBER-003", `${name}은(는) 프로퍼티라 ( ) 없이 써요. 예: 객체.${name}`);
    }
    return this.fail(span, "M-MEMBER-001", `${typeNameKo(owner)}에는 ${name}이(가) 없어요.`);
  }

  /** `super.push(x)`: the parent's method, without the child's override. */
  private superCall(call: Call, callee: Extract<Expr, { kind: "Member" }>): Type {
    this.need("super", callee.object.span, "super");
    if (!this.cls || !this.current) this.fail(callee.object.span, "M-SUPER-001", "super는 클래스의 메서드 안에서만 써요.");
    if (!this.cls.parent) this.fail(callee.object.span, "M-SUPER-002", `${this.cls.name}에는 부모 클래스가 없어요.`);
    const parentType = classType(this.cls.parent, this.cls.parentArgs);
    const method = this.classMethod(this.cls.parent, callee.name.text, callee.name.span, parentType);
    if (method.abstract) {
      this.fail(callee.name.span, "M-SUPER-003", `${method.owner.name}의 ${method.name}은(는) 몸통이 없어서 super로 부를 수 없어요.`);
    }
    this.result.types.set(callee.object, parentType);
    this.result.methods.set(call, { method, via: "super" });
    const { params, returns } = this.methodOn(method, parentType);
    this.checkArgs(call.args, params, method.name, call.span);
    return returns;
  }

  /** A member's parameter or return type, with E for the element type and K, V for a map's. */
  private memberSlot(slot: Member["params"][number] | Member["returns"], owner: Type): Type {
    const elem = hasElems(owner) || owner.kind === "PriorityQueue" ? owner.elem : CHAR;
    const key = isMap(owner) ? owner.key : elem;
    const value = isMap(owner) ? owner.value : elem;
    switch (slot) {
      case "E":
        return elem;
      case "K":
        return key;
      case "V":
        return value;
      case "Int":
        return INT;
      case "String":
        return STRING;
      case "Boolean":
        return BOOLEAN;
      case "Unit":
        return UNIT;
      case "IntRange":
        return INT_RANGE;
      case "ListOfString":
        return collection("List", STRING);
      case "ListOfE":
        return collection("List", elem);
      case "SetOfK":
        return collection("Set", key);
      case "CollectionOfV":
        return collection("Collection", value);
      case "NullableV":
        return nullable(value);
      // Before null (level 9) remove gives nothing back (D-69).
      case "VOrNothing":
        return this.knows("nullable") ? nullable(value) : UNIT;
      case "PlatformE":
        return canBeNull(elem) ? elem : { kind: "Nullable", of: elem, platform: true };
    }
  }

  private memberType(member: Member, owner: Type): Type {
    return this.memberSlot(member.returns, owner);
  }

  /** `list.size`, `text.length`, `list.indices`. */
  private property(node: Extract<Expr, { kind: "Member" }>): Type {
    if (node.object.kind === "Super") this.fail(node.span, "M-SUPER-001", "super는 super.메서드()처럼 부모의 메서드를 부를 때만 써요.");
    const owner = this.receiver(node.object, node.safe, node.name.text);
    const type = this.propertyOf(node, owner);
    return node.safe ? nullable(type) : type;
  }

  private propertyOf(node: Extract<Expr, { kind: "Member" }>, owner: Type): Type {
    if (owner.kind === "Class") {
      const prop = this.memberPropOf(node, owner);
      this.result.fields.set(node, prop);
      return this.propType(prop, owner);
    }
    const member = this.member(owner, node.name.text, node.name.span);
    if (!member.property) {
      this.fail(node.name.span, "M-MEMBER-004", `${member.name}은(는) ${member.name}()처럼 ( )를 붙여 불러요.`);
    }
    this.result.members.set(node, member);
    const type = this.memberType(member, owner);
    if (type.kind === "IntRange" && !this.rangeAllowed) {
      this.fail(node.span, "M-TYPE-006", `${member.name}은(는) for (i in list.${member.name})처럼 for 안에서만 써요.`);
    }
    return type;
  }

  /** `list.add(x)`, `deque.removeFirst()`, `text.split(",")`. */
  private methodCall(call: Call, callee: Extract<Expr, { kind: "Member" }>): Type {
    if (call.typeArgs.length > 0) this.fail(call.span, "M-CALL-004", "메서드에는 < >로 타입을 적지 않아요.");
    if (callee.object.kind === "Super") return this.superCall(call, callee);
    const owner = this.receiver(callee.object, callee.safe, `${callee.name.text}()`);
    const type = this.methodOf(call, callee, owner);
    return callee.safe ? nullable(type) : type;
  }

  private methodOf(call: Call, callee: Extract<Expr, { kind: "Member" }>, owner: Type): Type {
    if (owner.kind === "Class") {
      this.need("member", callee.name.span, ". 뒤에 이름을 쓰는 것");
      const method = this.classMethod(this.classes.get(owner.name)!, callee.name.text, callee.name.span, owner);
      this.result.methods.set(call, { method, via: "object" });
      const { params, returns } = this.methodOn(method, owner);
      this.checkArgs(call.args, params, method.name, call.span);
      return returns;
    }
    const member = this.member(owner, callee.name.text, callee.name.span);
    if (member.property) {
      this.fail(callee.name.span, "M-MEMBER-003", `${member.name}은(는) ( ) 없이 써요. 예: x.${member.name}`);
    }
    this.result.members.set(call, member);
    if (member.lambda) return this.lambdaMember(call, member, owner);
    if (call.args.length !== member.params.length) {
      this.fail(call.span, "M-CALL-001", `${member.name}에는 값을 ${member.params.length}개 넣어요. 지금은 ${call.args.length}개예요.`);
    }
    const elem = hasElems(owner) ? owner.elem : CHAR;
    call.args.forEach((arg, index) => {
      const want = this.memberSlot(member.params[index]!, owner);
      const type = this.expr(arg, want);
      this.platformFlow(arg, type, want, member.params[index] === "Int" ? "unbox" : "element");
      if (!isSubtype(type, want)) {
        this.fail(arg.span, "M-TYPE-012", `${member.name}에는 ${typeNameKo(want)}을(를) 넣어야 하는데 ${typeNameKo(type)}이(가) 왔어요.`);
      }
    });
    if (member.returns === "ListOfE" && !isOrdered(elem)) {
      this.fail(callee.name.span, "M-TYPE-018", `${typeNameKo(elem)}은(는) 크기 순서가 없어서 ${member.name}()할 수 없어요.`);
    }
    return this.memberType(member, owner);
  }

  /** filter, map, forEach, any, all, count, sumOf, sortedBy and sortedByDescending, each with its lambda. */
  private lambdaMember(call: Call, member: Member, owner: Type): Type {
    const elem = (owner as { elem: Type }).elem;
    if (member.name === "count" && call.args.length === 0) return INT;
    if (call.args.length !== 1) {
      this.fail(call.span, "M-CALL-001", `${member.name}에는 람다 하나를 넘겨요. 예: xs.${member.name} { ... }`);
    }
    const result = this.lambda(call.args[0]!, [elem], member.lambda!.wants, true, member.name);
    switch (member.name) {
      case "map":
        return collection("List", result);
      case "sumOf":
        return result;
      default:
        return this.memberType(member, owner);
    }
  }

  private callFunction(call: Call, fun: FunInfo, expected: Type | undefined): Type {
    this.result.calls.set(call, fun);
    if (fun.typeParams.length === 0) {
      this.checkArgs(call.args, fun.params, fun.name, call.span);
      return fun.returns;
    }
    const vars = new Set(fun.typeParams);
    const bind = this.genericArgs(call.args, fun.params, fun.typeParams, call.typeArgs.map((arg) => this.typeRef(arg)), fun.name, call.span, (b) => {
      if (expected) unify(fun.returns, expected, vars, b);
    });
    for (const name of fun.typeParams) this.bind(`fun:${fun.name}.${name}`, bind.get(name)!, call.span);
    return substitute(fun.returns, bind);
  }

}

/** Whether running these statements always ends in a return, as Kotlin needs for a function with a return type. */
function alwaysReturns(stmts: Stmt[]): boolean {
  return stmts.some((stmt) => {
    if (stmt.kind === "Return") return true;
    if (stmt.kind !== "ExprStmt") return false;
    const expr = stmt.expr;
    if (expr.kind === "If") return expr.otherwise !== null && alwaysReturns(expr.then.body) && alwaysReturns(expr.otherwise.body);
    if (expr.kind === "When") {
      return expr.entries.at(-1)?.isElse === true && expr.entries.every((entry) => alwaysReturns(entry.body.body));
    }
    return false;
  });
}

/** Whether `type` still has a type parameter of `vars` that `bind` does not settle. */
function mentions(type: Type, vars: Set<string>, bind: Map<string, Type>): boolean {
  if (type.kind === "TypeParam") return vars.has(type.name) && !bind.has(type.name);
  if (type.kind === "Class") return type.args.some((arg) => mentions(arg, vars, bind));
  if (isMap(type)) return mentions(type.key, vars, bind) || mentions(type.value, vars, bind);
  if (hasElems(type)) return mentions(type.elem, vars, bind);
  return false;
}

/** Learns what type parameters of `vars` stand for by matching a parameter's type with a value's type. */
function unify(param: Type, arg: Type, vars: Set<string>, bind: Map<string, Type>): void {
  if (param.kind === "TypeParam" && vars.has(param.name)) {
    const before = bind.get(param.name);
    if (!before) bind.set(param.name, arg);
    else if (!isSubtype(arg, before)) {
      const common = commonType([before, arg]);
      if (common) bind.set(param.name, common);
    }
    return;
  }
  if (param.kind === "Class" && arg.kind === "Class") {
    const seen = asSupertype(arg, param.shape);
    if (seen) param.args.forEach((each, i) => unify(each, seen.args[i]!, vars, bind));
    return;
  }
  if (isMap(param) && isMap(arg)) {
    unify(param.key, arg.key, vars, bind);
    unify(param.value, arg.value, vars, bind);
    return;
  }
  if (hasElems(param) && hasElems(arg)) unify(param.elem, arg.elem, vars, bind);
}

/** Whether a block always leaves where it is: return, break or continue on every path. */
function jumps(stmts: Stmt[]): boolean {
  return stmts.some((stmt) => {
    if (stmt.kind === "Return" || stmt.kind === "Break" || stmt.kind === "Continue") return true;
    if (stmt.kind !== "ExprStmt") return false;
    const expr = stmt.expr;
    if (expr.kind === "If") return expr.otherwise !== null && jumps(expr.then.body) && jumps(expr.otherwise.body);
    if (expr.kind === "When") return expr.entries.at(-1)?.isElse === true && expr.entries.every((entry) => jumps(entry.body.body));
    return false;
  });
}

/** What is known after paths meet: what every path that goes on knows. */
function joinFacts(paths: { facts: Facts; jumps: boolean }[]): Facts {
  const going = paths.filter((path) => !path.jumps);
  if (going.length === 0) return new Set();
  return new Set([...going[0]!.facts].filter((variable) => going.every((path) => path.facts.has(variable))));
}

/** Names given a new value (`x = ...`, `x += ...`) anywhere inside a node. */
function assignedNames(node: unknown): Set<string> {
  const names = new Set<string>();
  const walk = (value: unknown) => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") {
      const record = value as { kind?: string; target?: { kind: string; name?: string } };
      if (record.kind === "Assign" && record.target?.kind === "Name") names.add(record.target.name!);
      for (const [key, child] of Object.entries(value)) if (key !== "span") walk(child);
    }
  };
  walk(node);
  return names;
}

/** Whether a break inside these statements leaves this loop (not one nested inside it). */
function hasBreak(stmts: Stmt[]): boolean {
  const walk = (value: unknown): boolean => {
    if (Array.isArray(value)) return value.some(walk);
    if (!value || typeof value !== "object") return false;
    const record = value as { kind?: string };
    if (record.kind === "Break") return true;
    if (record.kind === "While" || record.kind === "For" || record.kind === "Lambda") return false;
    return Object.entries(value).some(([key, child]) => key !== "span" && walk(child));
  };
  return walk(stmts);
}

/** An expression as it reads in the source, for messages: `head`, `node.next`. */
function exprText(expr: Expr): string {
  if (expr.kind === "Name") return expr.name;
  if (expr.kind === "This") return "this";
  if (expr.kind === "Member") return `${exprText(expr.object)}${expr.safe ? "?." : "."}${expr.name.text}`;
  if (expr.kind === "Call") return `${exprText(expr.callee)}()`;
  return "이 값";
}

/** A type as kotlinc writes it in a message (`kotlin.Int`, `Node?`); undefined where that is not pinned. */
function kotlinType(type: Type): string | undefined {
  if (type.kind === "Nullable") {
    const inner = kotlinType(type.of);
    return inner && !type.platform ? `${inner}?` : undefined;
  }
  if (["Int", "Double", "Boolean", "Char", "String"].includes(type.kind)) return `kotlin.${type.kind}`;
  if (type.kind === "Class" && type.args.length === 0) return type.name;
  return undefined;
}

/** The name most like `name`, when one is a slip away (a letter or two). */
function closest(name: string, names: string[]): string | undefined {
  const most = name.length <= 3 ? 1 : 2;
  let best: string | undefined;
  let bestDistance = most + 1;
  for (const other of new Set(names)) {
    if (other === name) continue;
    const d = distance(name, other);
    if (d < bestDistance) {
      best = other;
      bestDistance = d;
    }
  }
  return best;
}

/** Edits from one word to another, a swap of two letters side by side counting as one. */
function distance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
    }
  }
  return d[a.length]![b.length]!;
}
