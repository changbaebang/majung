import { lex, Positions, type Token } from "./lexer.ts";
import { parse } from "./parser.ts";
import type { Program } from "./ast.ts";
import { check } from "./check.ts";
import { lower } from "./lower.ts";
import type { IrProgram } from "./ir.ts";
import { generate, type LineMapEntry } from "./codegen.ts";
import { MajungError } from "./errors.ts";
import { HIGHEST_LEVEL, IMPLEMENTED_LEVEL, LOWEST_LEVEL, readLevel } from "./levels.ts";
import { STRUCTURES, type Structure } from "./structures.ts";

// The playground offers the levels and moves a file between them.
export { LEVELS, readLevel, withLevel } from "./levels.ts";

// web/ imports only this file, so what it needs to name is passed on from here.
export type { Token, TokenKind } from "./lexer.ts";
export type { Span } from "./span.ts";
export type { MajungError, Stage } from "./errors.ts";
export type { LineMapEntry } from "./codegen.ts";

/** Everything the playground shows. Each stage is filled in as far as compiling got. */
export type CompileResult = {
  level: number | null;
  tokens: Token[] | null;
  ast: Program | null;
  ir: IrProgram | null;
  js: string | null;
  lineMap: LineMapEntry[];
  /** The program as one Kotlin file, with the 마중 structures it uses linked in (D-111, D-112). */
  kotlin: string | null;
  error: MajungError | null;
};

export type CompileOptions = {
  /** Overrides the level written at the top of the file (D-17). */
  level?: number;
  /** Records each step of a run for the step view (D-86). */
  trace?: boolean;
  /**
   * The drawer: files of the learner's own data structures, compiled together with the source
   * (DESIGN 13절, D-95). A drawer file takes part when its level is not above the source's.
   */
  drawer?: SourceFile[];
};

/** A file by name, such as a drawer file `Stack.kt`. */
export type SourceFile = { name: string; source: string };

const START = { line: 1, column: 1, start: 0, end: 0 };

/** Which level to compile at: the option, else the file's comment (D-17). */
/**
 * The drawer files that take part at this level, parsed with their own file name in every span.
 * A drawer holds classes and functions only, from level 5 (where files have `fun main()`).
 */
function drawerPrograms(files: SourceFile[], level: number): Program[] {
  if (level < 5) return [];
  const programs: Program[] = [];
  for (const { name, source } of files) {
    const positions = new Positions(source, name);
    const own = readLevel(source);
    if (own === null) {
      throw new MajungError("level", positions.span(0, 0), "M-LEVEL-001", `서랍의 ${name} 맨 위 주석에 레벨을 적어 주세요. 예: // 레벨 8`);
    }
    if (own > level) continue;
    const program = parse(lex(source, undefined, positions), source, positions);
    const imported = program.body.find((stmt) => stmt.kind === "Import");
    if (imported) throw new MajungError("parse", imported.span, "M-IMPORT-003", "서랍 파일에는 import를 쓰지 않아요. import는 문제 파일 맨 위에 써요.");
    programs.push(program);
  }
  return programs;
}

/**
 * The 마중 structures a program uses (D-109): those whose name it writes, unless it declares a class
 * of that name itself, which then takes the place of the structure (D-119).
 */
function usedStructures(tokens: Token[], programs: Program[]): Structure[] {
  const declared = new Set(programs.flatMap((p) => p.body).flatMap((stmt) => (stmt.kind === "ClassDecl" ? [stmt.name.text] : [])));
  const named = new Set(tokens.filter((token) => token.kind === "IDENT").map((token) => token.text));
  return STRUCTURES.filter((structure) => named.has(structure.name) && !declared.has(structure.name));
}

/** A structure's classes, with the file name in every span; its import is the program's (Heap.kt). */
function structureProgram(structure: Structure): Program {
  const positions = new Positions(structure.source, structure.file);
  const program = parse(lex(structure.source, undefined, positions), structure.source, positions);
  return { ...program, body: program.body.filter((stmt) => stmt.kind !== "Import") };
}

const IMPORT = /^import\s+\S+\s*$/;

/**
 * The Kotlin file kotlinc runs: the source's opening comments, every import, the link classes of
 * the structures it uses, then the rest of the source as written. Imports must come first in Kotlin.
 */
export function kotlinFile(source: string, used: Structure[]): string {
  if (used.length === 0) return source;
  const lines = source.split("\n");
  let head = 0;
  while (head < lines.length && lines[head]!.startsWith("//")) head++;
  const sources = used.map((structure) => structure.source.trimEnd().split("\n"));
  const imports = [...new Set([...lines, ...sources.flat()].filter((line) => IMPORT.test(line)).map((line) => line.trim()))];
  const rest = lines.slice(head).filter((line) => !IMPORT.test(line));
  while (rest.length > 0 && rest[0]!.trim() === "") rest.shift();
  // An import goes to the top, and the blank line after it with it.
  const linked = sources.map((each) => each.filter((line, i) => !IMPORT.test(line) && !(line === "" && IMPORT.test(each[i - 1] ?? ""))).join("\n"));
  return [...lines.slice(0, head), ...(imports.length > 0 ? ["", ...imports] : []), "", linked.join("\n\n"), "", ...rest].join("\n");
}

function levelOf(source: string, option: number | undefined): number {
  const level = option ?? readLevel(source);
  if (level === null) {
    throw new MajungError("level", START, "M-LEVEL-001", "파일 맨 위 주석에 레벨을 적어 주세요. 예: // 레벨 1");
  }
  if (!Number.isInteger(level) || level < LOWEST_LEVEL || level > HIGHEST_LEVEL) {
    throw new MajungError("level", START, "M-LEVEL-001", `레벨은 ${LOWEST_LEVEL}부터 ${HIGHEST_LEVEL}까지예요. 지금은 ${level}이에요.`);
  }
  if (level > IMPLEMENTED_LEVEL) {
    throw new MajungError(
      "level",
      START,
      "M-LEVEL-002",
      `레벨 ${level}${topic(level)} 아직 만들고 있어요. 지금 마중은 레벨 ${IMPLEMENTED_LEVEL}까지 실행할 수 있어요.`,
    );
  }
  return level;
}

export function compile(source: string, options: CompileOptions = {}): CompileResult {
  const result: CompileResult = { level: null, tokens: null, ast: null, ir: null, js: null, lineMap: [], kotlin: null, error: null };
  try {
    result.level = levelOf(source, options.level);
    result.tokens = lex(source);
    result.ast = parse(result.tokens, source);
    // The drawer's classes come first, then the source; together they are one Kotlin program.
    const drawer = drawerPrograms(options.drawer ?? [], result.level);
    const used = usedStructures(result.tokens, [result.ast, ...drawer]);
    const structures = used.map(structureProgram);
    const before = [...structures, ...drawer];
    const whole: Program = before.length === 0 ? result.ast : { ...result.ast, body: [...before.flatMap((p) => p.body), ...result.ast.body] };
    const checked = check(whole, result.level);
    result.ir = lower(whole, checked);
    const output = generate(result.ir, options.trace ?? false);
    result.js = output.js;
    result.lineMap = output.lineMap;
    result.kotlin = kotlinFile(source, used);
  } catch (error) {
    // Anything else is a bug in the compiler and should surface as one.
    if (!(error instanceof MajungError)) throw error;
    result.error = error;
  }
  return result;
}

/** A value in the step view: text such as `3`, `"가"` and `null`, or the id of an object card. */
export type Value = { text: string } | { ref: number };

/** An object the program can reach at a step, drawn by its kind (D-85). */
export type Card = {
  id: number;
  kind: "list" | "deque" | "set" | "map" | "values" | "pq" | "object";
  /** The Kotlin type: `MutableList<Int>`, or the class's name. */
  type: string;
  items?: Value[];
  entries?: [Value, Value][];
  /** An object's fields; `link` ones hold the same class (next, left, right). */
  fields?: { name: string; value: Value; link: boolean }[];
};

export type Frame = { name: string; vars: { name: string; type: string; value: Value }[] };

export type Step = {
  /** The source line about to run, or null once the program has finished. */
  line: number | null;
  /** The drawer file that line is in; none for the source itself. */
  file?: string;
  /** The program first, the innermost call last. */
  frames: Frame[];
  cards: Card[];
  /** How many lines had been printed. */
  printed: number;
};

export type RunResult = {
  output: string[];
  error: string | null;
  /** With code compiled with trace: each step, up to STEP_LIMIT. */
  steps: Step[];
  /** More steps ran than were kept (D-86). */
  truncated: boolean;
};

/** The most steps a run keeps for the step view (D-86). */
export const STEP_LIMIT = 20_000;

/** Runs compiled JavaScript and collects what it prints, and each step when it was compiled with trace. */
export function run(js: string): RunResult {
  const result: RunResult = { output: [], error: null, steps: [], truncated: false };
  const record = (step: Omit<Step, "printed">): boolean => {
    if (result.steps.length >= STEP_LIMIT) {
      result.truncated = true;
      return false;
    }
    result.steps.push({ ...step, printed: result.output.length });
    return true;
  };
  try {
    // Standing in for console collects what println writes, and the steps.
    new Function("console", js)({ log: (line: string) => result.output.push(line), record });
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
  }
  return result;
}

/** 은 or 는 after a number as Korean reads it: 일, 삼, 육, 칠, 팔, 십 end in a consonant. */
function topic(n: number): string {
  const last = n % 10 === 0 ? 0 : n % 10;
  return [0, 1, 3, 6, 7, 8].includes(last) ? "은" : "는";
}
